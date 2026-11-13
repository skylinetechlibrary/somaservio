// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";
// @deno-types="https://esm.sh/pdf-lib@1.17.1/cjs/index.d.ts"
import { PDFDocument, rgb, StandardFonts, degrees } from "https://esm.sh/pdf-lib@1.17.1?no-check";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Extract JWT from Authorization header
    const authHeader = req.headers.get('Authorization') || '';
    const jwt = authHeader.startsWith('Bearer ')
      ? authHeader.substring('Bearer '.length)
      : '';
    if (!jwt) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Caller-scoped client: every database read/write below runs as the
    // signed-in user, so row-level security decides which resources they may
    // reach. The privileged client is only used to fetch the file bytes AFTER
    // the caller has been authorized for this exact resource.
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? '',
      { global: { headers: { Authorization: `Bearer ${jwt}` } }, auth: { persistSession: false } }
    );
    const storageAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(jwt);
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { resourceId } = await req.json();

    if (!resourceId || typeof resourceId !== 'string' || !/^[0-9a-f-]{36}$/i.test(resourceId)) {
      return new Response(
        JSON.stringify({ error: 'Resource ID is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Resource lookup under the caller's own access rules: unapproved,
    // private, other-level or otherwise hidden resources are not returned.
    const { data: resource, error: resourceError } = await supabaseClient
      .from('resources')
      .select('id, title, file_path, file_type, is_free, uploader_id, uploaded_by_user_id, download_count')
      .eq('id', resourceId)
      .maybeSingle();

    if (resourceError || !resource || !resource.file_path) {
      return new Response(
        JSON.stringify({ error: 'Resource not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user can download (download limit)
    const { data: canDownload, error: limitError } = await supabaseClient
      .rpc('can_download_resource', { _user_id: user.id, _resource_id: resourceId });

    if (limitError) {
      console.error('Error checking download limit:', limitError);
      return new Response(
        JSON.stringify({ error: 'Failed to check download limits' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!canDownload) {
      return new Response(
        JSON.stringify({ error: 'Download limit reached for this resource' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Paid resources are view-only: only their uploader may download the file.
    const isUploader = resource.uploader_id === user.id || resource.uploaded_by_user_id === user.id;
    if (resource.is_free === false && !isUploader) {
      return new Response(
        JSON.stringify({ error: 'Paid resources can be viewed but not downloaded' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get user profile
    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('first_name, last_name')
      .eq('id', user.id)
      .single();

    if (profileError) {
      console.error('Error fetching profile:', profileError);
    }

    // Download file: prefer Cloudflare R2, fall back to Supabase Storage for legacy files.
    let fileData: Blob | null = null;
    try {
      const { presignR2Url, r2Config } = await import('../_shared/r2.ts');
      const key = `library-resources/${resource.file_path}`;
      const r2Url = await presignR2Url(r2Config(), 'GET', key, 300);
      const r2Res = await fetch(r2Url);
      if (r2Res.ok) {
        fileData = await r2Res.blob();
      } else {
        console.warn('R2 fetch failed, falling back to Supabase:', r2Res.status);
      }
    } catch (e) {
      console.warn('R2 not available, falling back to Supabase:', e);
    }
    if (!fileData) {
      const { data, error: downloadError } = await storageAdmin.storage
        .from('library-resources')
        .download(resource.file_path);
      if (downloadError || !data) {
        console.error('Error downloading file:', downloadError);
        return new Response(
          JSON.stringify({ error: 'Failed to download file' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      fileData = data;
    }

    let finalFileData = fileData;

    // Only watermark PDFs
    if (resource.file_type === 'application/pdf' || resource.file_path.toLowerCase().endsWith('.pdf')) {
      try {
        const arrayBuffer = await fileData.arrayBuffer();
        const pdfDoc = await PDFDocument.load(arrayBuffer);
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

        // Watermark text
        const userName = profile 
          ? `${profile.first_name} ${profile.last_name}` 
          : user.email;
        const downloadDate = new Date().toLocaleString();
        const watermarkText = `Downloaded by: ${userName}\nDate: ${downloadDate}\nLicensed to: ${user.email}`;

        // Add watermark to each page
        const pages = pdfDoc.getPages();
        for (const page of pages) {
          const { width, height } = page.getSize();
          const fontSize = 10;
          const textLines = watermarkText.split('\n');

          // Add watermark in bottom right corner
          let yOffset = 30;
          for (let i = textLines.length - 1; i >= 0; i--) {
            const text = textLines[i];
            const textWidth = font.widthOfTextAtSize(text, fontSize);
            page.drawText(text, {
              x: width - textWidth - 20,
              y: yOffset,
              size: fontSize,
              font: font,
              color: rgb(0.5, 0.5, 0.5),
              opacity: 0.7,
            });
            yOffset += fontSize + 2;
          }

          // Add diagonal watermark in center
          page.drawText(`Licensed to ${userName}`, {
            x: width / 2 - 100,
            y: height / 2,
            size: 40,
            font: font,
            color: rgb(0.9, 0.9, 0.9),
            opacity: 0.1,
            rotate: degrees(45),
          });
        }

        const pdfBytes = await pdfDoc.save();
        finalFileData = new Blob([pdfBytes], { type: 'application/pdf' });
      } catch (error) {
        console.error('Error watermarking PDF:', error);
        // Continue with original file if watermarking fails
      }
    }

    // Derive filename and content-type from stored metadata and file path
    const pathName = (resource.file_path || '').split('/').pop() || 'file';
    const ext = pathName.includes('.') ? pathName.split('.').pop() || '' : '';
    const titleHasExt = /\.[A-Za-z0-9]+$/.test(resource.title || '');
    const downloadFileName = titleHasExt
      ? resource.title
      : ext
        ? `${resource.title}.${ext}`
        : pathName;

    const mimeMap: Record<string, string> = {
      pdf: 'application/pdf',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ppt: 'application/vnd.ms-powerpoint',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      xls: 'application/vnd.ms-excel',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      csv: 'text/csv',
      txt: 'text/plain',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      gif: 'image/gif',
      zip: 'application/zip',
    };

    const inferredMime = resource.file_type
      || finalFileData.type
      || mimeMap[(ext || '').toLowerCase()]
      || 'application/octet-stream';

    // Record the download and increment counter (only after successful file retrieval)
    try {
      await supabaseClient
        .from('downloads')
        .insert({ user_id: user.id, resource_id: resourceId });

      await supabaseClient
        .from('resources')
        .update({ download_count: (resource.download_count || 0) + 1 })
        .eq('id', resourceId);
    } catch (error) {
      console.error('Error recording download:', error);
      // Continue with download even if recording fails
    }

    // Return the file with correct headers
    return new Response(finalFileData, {
      headers: {
        ...corsHeaders,
        'Content-Type': inferredMime,
        'Content-Disposition': `attachment; filename="${downloadFileName}"`,
        'Cache-Control': 'private, max-age=0, must-revalidate',
      },
    });
  } catch (error) {
    console.error('Error in download-resource function:', error);
    return new Response(
      JSON.stringify({ error: 'Download failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});