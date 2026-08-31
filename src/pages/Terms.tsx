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

const Terms = () => (
  <div className="min-h-screen bg-background">
    <Seo
      title="Terms and Conditions | SOMA KONNECT"
      description="The terms and conditions governing the use of the SOMA KONNECT education platform."
      path="/terms"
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
        <h1 className="text-lg font-bold text-foreground sm:text-xl">Terms and Conditions</h1>
      </div>
    </header>

    <main className="container mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6">
      <p className="text-sm text-muted-foreground">
        Last updated: 31 August 2026. These Terms and Conditions ("Terms") form a binding agreement between you and
        SOMA KONNECT ("SOMA KONNECT", "we", "us" or "our"). By creating an account, accessing or using the SOMA
        KONNECT website, mobile experience, dashboards or any related service (together, the "Platform"), you confirm
        that you have read, understood and accepted these Terms. If you do not accept them, you must not use the
        Platform.
      </p>

      <Section title="1. Who may use SOMA KONNECT">
        <p>
          The Platform serves learners, teachers, schools, independent creators, service providers, employers and
          examination boards. You may create an account if you are at least 13 years old. If you are under 18, you must
          have permission from a parent, guardian or school, and that adult accepts these Terms on your behalf.
        </p>
        <p>
          School, examination board, creator and service provider accounts are subject to review and approval by SOMA
          KONNECT before institutional features are unlocked. We may decline, suspend or revoke approval at any time.
        </p>
      </Section>

      <Section title="2. Your account">
        <p>
          You must provide accurate registration details, including your real name, a valid email address, your
          country, contact number, curriculum and education level. You are responsible for keeping your password
          confidential and for all activity that happens under your account.
        </p>
        <p>
          Accounts are personal. Do not share, sell or transfer your login credentials. Notify us immediately at
          support@somakonnect.com if you suspect unauthorised access.
        </p>
        <p>
          Email verification is required. Accounts that have not confirmed their email address cannot sign in.
        </p>
      </Section>

      <Section title="3. Acceptable use">
        <p>You agree not to use the Platform to:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>upload content you do not own or have no right to publish;</li>
          <li>post material that is unlawful, hateful, harassing, obscene, defamatory or harmful to minors;</li>
          <li>impersonate any person, school or institution, or misrepresent your role;</li>
          <li>attempt to bypass access controls, roles, education-level scoping or security measures;</li>
          <li>scrape, mine, resell or redistribute Platform content without written permission;</li>
          <li>upload malware or interfere with the availability or performance of the Platform;</li>
          <li>use automated systems to create accounts, inflate views, likes, shares or downloads.</li>
        </ul>
        <p>We may remove content and suspend or terminate accounts that breach these rules, without prior notice.</p>
      </Section>

      <Section title="4. Content, resources and copyright">
        <p>
          You retain ownership of the resources, videos, anthems, images, courses and other material you upload ("Your
          Content"). By uploading, you grant SOMA KONNECT a worldwide, non-exclusive, royalty-free licence to host,
          store, reproduce, adapt for display, distribute and stream Your Content solely for the purpose of operating,
          promoting and improving the Platform.
        </p>
        <p>
          You confirm that you own Your Content or have all necessary permissions, and that it does not infringe any
          third-party copyright or other rights. Uploaders control whether files may be downloaded; where downloads are
          disabled, users may only preview the material in the Platform.
        </p>
        <p>
          Copyright complaints may be sent to copyright@somakonnect.com with the URL, a description of the work and
          proof of ownership. We operate a repeat-infringer policy and will disable offending content and, where
          appropriate, terminate the account.
        </p>
      </Section>

      <Section title="5. Schools, teachers and learners">
        <p>
          Schools may invite teachers and learners, assign classes, streams and subjects, publish content to their
          school space or the public library, and manage discipline statuses. School administrators are responsible for
          the accuracy and lawfulness of the data they enter about their staff and students.
        </p>
        <p>
          Content published by a school belongs to that school. Teachers may edit content they created for a school but
          may not delete school-owned content; only school administrators may do so.
        </p>
        <p>
          Learners only see content matching their curriculum and education level. SOMA KONNECT is not responsible for
          academic outcomes, grades or the accuracy of teaching material uploaded by third parties.
        </p>
      </Section>

      <Section title="6. Payments, courses and exams">
        <p>
          Some features — including paid courses, exam papers and marketplace listings — may carry a fee. All prices
          are displayed in Uganda Shillings (UGX) unless stated otherwise and are inclusive of applicable taxes where
          required by law.
        </p>
        <p>
          Payments are processed by third-party providers. Except where the law requires otherwise, purchases of
          digital content that has been accessed or downloaded are non-refundable. Where a payment fails, is reversed
          or is disputed, we may revoke access to the related content.
        </p>
      </Section>

      <Section title="7. Availability and changes">
        <p>
          We work to keep the Platform available at all times but do not guarantee uninterrupted service. Features may
          be added, modified or withdrawn. We may perform maintenance, apply security updates or change these Terms;
          material changes will be announced within the Platform or by email.
        </p>
      </Section>

      <Section title="8. Termination">
        <p>
          You may stop using the Platform and request deletion of your account at any time. We may suspend or terminate
          your access if you breach these Terms, if required by law, or if continued access poses a risk to other
          users. Content already lawfully shared with a school or the public library may remain accessible where an
          institution owns it.
        </p>
      </Section>

      <Section title="9. Disclaimers and liability">
        <p>
          The Platform and its content are provided "as is". To the maximum extent permitted by law, SOMA KONNECT
          excludes all implied warranties and is not liable for indirect, incidental or consequential loss, loss of
          data, loss of profit or loss of academic opportunity. Nothing in these Terms limits liability that cannot be
          excluded by law.
        </p>
      </Section>

      <Section title="10. Governing law">
        <p>
          These Terms are governed by the laws of the Republic of Uganda. Disputes shall be submitted to the exclusive
          jurisdiction of the courts of Uganda, without prejudice to any mandatory consumer protections available in
          your country of residence.
        </p>
      </Section>

      <Section title="11. Contact us">
        <p>
          Questions about these Terms? Write to legal@somakonnect.com or use the in-app support channel. See also our{" "}
          <Link to="/privacy" className="font-medium text-primary hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </Section>
    </main>
  </div>
);

export default Terms;
