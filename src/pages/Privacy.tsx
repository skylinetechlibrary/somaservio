import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Seo from "@/components/seo/Seo";
import somaLogo from "@/assets/soma-logo-new.png";

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-3">
    <h2 className="text-lg font-semibold text-foreground sm:text-xl">{title}</h2>
    <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
  </section>
);

const Privacy = () => (
  <div className="min-h-screen bg-background">
    <Seo
      title="Privacy Policy | SOMA KONNECT"
      description="How SOMA KONNECT collects, uses, stores and protects your personal data."
      path="/privacy"
    />
    <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur">
      <div className="container mx-auto flex items-center gap-3 p-4">
        <Link
          to="/auth"
          className="flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <img src={somaLogo} alt="SOMA KONNECT" className="h-8 w-8 rounded-full border border-border bg-card" />
        <h1 className="text-lg font-bold text-foreground sm:text-xl">Privacy Policy</h1>
      </div>
    </header>

    <main className="container mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6">
      <p className="text-sm text-muted-foreground">
        Last updated: 31 August 2026. This Privacy Policy explains how SOMA KONNECT collects, uses, shares and protects
        personal data when you use the SOMA KONNECT platform. SOMA KONNECT is the data controller for the information
        described below.
      </p>

      <Section title="1. Information we collect">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <span className="font-medium text-foreground">Account data:</span> first and last name, email address,
            password (stored hashed), country, contact number, curriculum, education level and role.
          </li>
          <li>
            <span className="font-medium text-foreground">Profile data:</span> profile photo, bio, school membership,
            class and stream, teaching subjects, professional titles and verification status.
          </li>
          <li>
            <span className="font-medium text-foreground">Content data:</span> resources, videos, anthems, memos,
            updates, courses, comments, reviews, messages and any files you upload.
          </li>
          <li>
            <span className="font-medium text-foreground">Usage data:</span> views, watch sessions, likes, shares,
            downloads, bookmarks, searches, pages visited, device type, browser and approximate location derived from
            your IP address.
          </li>
          <li>
            <span className="font-medium text-foreground">Transaction data:</span> orders for exams, courses and
            marketplace items, and the payment status returned by our payment partners. We never store full card
            numbers.
          </li>
        </ul>
      </Section>

      <Section title="2. How we use your information">
        <ul className="list-disc space-y-1 pl-5">
          <li>to create and secure your account and verify your email address;</li>
          <li>to show content that matches your country, curriculum and education level;</li>
          <li>to operate school dashboards, invitations, classes, attendance and activity tracking;</li>
          <li>to power recommendations for videos, live lessons and resources;</li>
          <li>to process payments, orders and certificates;</li>
          <li>to send service notifications, invitations and, where you allow it, product updates;</li>
          <li>to detect abuse, enforce our Terms and comply with legal obligations.</li>
        </ul>
      </Section>

      <Section title="3. Legal bases">
        <p>
          We process personal data to perform our contract with you (providing the Platform), on the basis of our
          legitimate interests (security, analytics, product improvement), with your consent (optional communications
          and certain cookies), and where processing is necessary to comply with the law.
        </p>
      </Section>

      <Section title="4. Sharing your information">
        <p>We share personal data only where necessary, with:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <span className="font-medium text-foreground">Your school:</span> if you join a school as a teacher or
            learner, its administrators can see your profile, class, activity within the school and content you publish
            to the school.
          </li>
          <li>
            <span className="font-medium text-foreground">Service providers:</span> hosting, database and
            authentication (Supabase), file storage and delivery (Cloudflare R2), email delivery, analytics and payment
            processors — all bound by confidentiality obligations.
          </li>
          <li>
            <span className="font-medium text-foreground">Other users:</span> information you choose to make public,
            such as your public profile, uploaded content, reviews and comments.
          </li>
          <li>
            <span className="font-medium text-foreground">Authorities:</span> where required by valid legal process or
            to protect the rights and safety of users.
          </li>
        </ul>
        <p>We do not sell your personal data.</p>
      </Section>

      <Section title="5. Children and learners">
        <p>
          Learner accounts may be created by a school on behalf of a student. Schools are responsible for obtaining any
          parental consent required in their jurisdiction. Learner activity monitoring is confined to interactions
          within that learner's own school. We do not run behavioural advertising to learners.
        </p>
      </Section>

      <Section title="6. Storage, security and retention">
        <p>
          Data is stored on managed cloud infrastructure with encryption in transit. Access to databases is protected by
          row-level security policies so that users can only reach records they are entitled to see. Files are served
          from Cloudflare R2 through signed or controlled endpoints.
        </p>
        <p>
          We retain account data for as long as your account is active and for a limited period afterwards to meet legal
          and accounting requirements. Content published to a school or the public library may be retained by that
          institution after your account closes.
        </p>
      </Section>

      <Section title="7. Your rights">
        <p>
          Subject to local law, you may request access to your data, correction of inaccurate data, deletion of your
          account, a copy of your data in a portable format, restriction of processing, or object to processing based on
          legitimate interests. You may withdraw consent for optional communications at any time. Send requests to
          privacy@somakonnect.com; we respond within 30 days.
        </p>
      </Section>

      <Section title="8. Cookies and local storage">
        <p>
          We use cookies, localStorage and sessionStorage to keep you signed in, remember your last page, save unsent
          form drafts, cache content for performance and store your preferences. Blocking these may stop core features
          such as sign-in and draft recovery from working.
        </p>
      </Section>

      <Section title="9. International transfers">
        <p>
          Our infrastructure providers may process data outside your country. Where this happens, we rely on
          contractual safeguards with those providers to protect your information to a comparable standard.
        </p>
      </Section>

      <Section title="10. Changes and contact">
        <p>
          We may update this Policy; material changes will be announced in the Platform or by email. Questions,
          complaints or data requests: privacy@somakonnect.com. See also our{" "}
          <Link to="/terms" className="font-medium text-primary hover:underline">
            Terms and Conditions
          </Link>
          .
        </p>
      </Section>
    </main>
  </div>
);

export default Privacy;
