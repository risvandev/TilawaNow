"use client";

import Link from "next/link";
import { ChevronLeft, Clock } from "lucide-react";
import { useSmartBack } from "@/hooks/use-smart-back";

const EFFECTIVE_DATE = "December 22, 2026";
const CONTACT_EMAIL = "risvandev@gmail.com";

const H3 = ({ children }: { children: React.ReactNode }) => (
  <h3 className="text-xl font-bold text-foreground border-b border-border pb-2 w-fit">{children}</h3>
);
const H4 = ({ children }: { children: React.ReactNode }) => (
  <h4 className="font-bold text-foreground">{children}</h4>
);
const List = ({ children }: { children: React.ReactNode }) => (
  <ul className="list-disc pl-5 space-y-1.5">{children}</ul>
);
const Strong = ({ children }: { children: React.ReactNode }) => (
  <span className="font-semibold text-foreground">{children}</span>
);

const PrivacyPolicy = () => {
  const handleBack = useSmartBack("/");

  return (
    <div className="min-h-screen bg-background pt-6 md:pt-32 pb-20 md:pb-40 selection:bg-primary/10">
      <div className="container mx-auto px-6 max-w-2xl">
        <button
          onClick={handleBack}
          className="group inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors mb-6 md:mb-20"
        >
          <ChevronLeft className="w-3 h-3 transition-transform group-hover:-translate-x-1" />
          Back
        </button>

        <header className="mb-8 md:mb-24">
          <h1 className="text-4xl md:text-5xl font-black tracking-tight mb-8">Privacy Policy.</h1>
          <div className="flex items-center gap-4 text-xs font-mono text-muted-foreground uppercase bg-muted/50 w-fit px-4 py-2 rounded-md border border-border/50">
            <Clock className="w-3 h-3" />
            <span>Effective: {EFFECTIVE_DATE}</span>
          </div>
        </header>

        <div className="space-y-16 text-muted-foreground leading-relaxed text-sm md:text-base">
          <section className="space-y-6">
            <h2 className="text-xl font-bold text-foreground">Privacy Policy for TilawaNow</h2>
            <p>
              TilawaNow (“we,” “our,” or “us”) is a free, open-source platform for reading, listening to and reflecting on
              the Holy Qur’an. This policy explains what information is involved when you use TilawaNow, where it goes,
              and the choices you have.
            </p>
            <div className="bg-muted p-6 rounded-2xl border border-border/50 space-y-3">
              <p className="font-bold text-foreground">In short</p>
              <List>
                <li>TilawaNow has <Strong>no accounts</Strong>. You don’t sign up or sign in to use it.</li>
                <li>Your reading and listening progress, streaks, marks, Khatmah, playlists, followed reciters, name, settings and downloaded surahs are <Strong>saved only in your browser, on your device</Strong>. We don’t receive or store them.</li>
                <li>Some features contact other services directly from your browser, such as Quran.com for text and audio, Puter for Ask AI, and Razorpay for donations. Those are listed below.</li>
                <li>We do not sell your data, show ads, or build profiles about you.</li>
              </List>
            </div>
          </section>

          <section className="space-y-8">
            <H3>1. Information kept on your device</H3>
            <p>
              Everything that personalises TilawaNow is stored by your browser on your device, using local storage,
              session storage and Cache Storage:
            </p>
            <List>
              <li>Reading history, ayahs read, daily activity and streak</li>
              <li>Listening history, followed reciters, playlists and Listen later</li>
              <li>Marks (bookmarks) and Khatmah progress</li>
              <li>The name you choose to be greeted by (optional)</li>
              <li>Preferences such as theme, script, translation, reciter, text size and reading view</li>
              <li>Surahs you download for offline use (text, translation, audio and page fonts), and recently visited pages so the app can open offline</li>
              <li>Your current AI chat, which is kept only until you close the tab</li>
            </List>
            <p>
              This information never leaves your device unless you choose to move it, for example by downloading a backup
              file from <Strong>Settings → Your data</Strong>. Because we don’t have a copy, we cannot recover it for you.
              Clearing your browser’s site data, or using <Strong>Clear all my data</Strong> in Settings, deletes it
              permanently. Some browsers, including Safari on iPhone and iPad, may also delete stored data for sites you
              haven’t opened in a while.
            </p>
          </section>

          <section className="space-y-8">
            <H3>2. Information that reaches us</H3>
            <div className="space-y-4">
              <H4>A. Messages you send us</H4>
              <p>
                If you email us or message us on WhatsApp, we receive your message and whatever details your email or
                WhatsApp account shares, such as your address, name or phone number. We use them only to reply, and keep
                them only as long as needed to handle your request and for our records. Email and WhatsApp are run by
                their own providers under their own privacy policies.
              </p>
            </div>
            <div className="space-y-4">
              <H4>B. Hosting and usage statistics</H4>
              <p>
                TilawaNow is hosted on Vercel. Like any website, the servers that deliver it receive technical
                information with each request, such as your IP address, browser type and the page requested, and keep it
                in short-lived logs for security and reliability. We use Vercel Web Analytics to count page views and
                understand which features are used. It does not use cookies and does not identify you personally.
              </p>
            </div>
            <div className="space-y-4">
              <H4>C. Donations</H4>
              <p>
                Donations are processed by Razorpay. Your payment details are entered into Razorpay’s checkout and are
                handled under Razorpay’s privacy policy. We receive confirmation of the payment, its amount and the
                details Razorpay shares with merchants. We never see or store your full card or bank details.
              </p>
            </div>
          </section>

          <section className="space-y-6">
            <H3>3. Services your browser contacts directly</H3>
            <p>
              To show and play the Qur’an, your browser requests content directly from these providers. The app’s own typefaces are served by TilawaNow itself. They receive
              standard request information, such as your IP address, and handle it under their own policies:
            </p>
            <List>
              <li><Strong>Quran.com / Quran Foundation</Strong>, including their audio servers (QuranCDN and QuranicAudio): Qur’an text, translations, tafsir, word-by-word data, reciter details, recitation audio and Mushaf page fonts</li>
              <li><Strong>Puter</Strong>: Ask AI, surah explanations and the help assistant (see section 4), only when you use them</li>
              <li><Strong>Razorpay</Strong>: the donation checkout, only when you donate</li>
            </List>
          </section>

          <section className="space-y-6">
            <H3>4. AI features</H3>
            <p>
              Ask AI, surah explanations and the help assistant run through <Strong>Puter.js</Strong> in your browser. To use them you sign in
              to Puter with a Puter account; that sign-in is between you and Puter, not TilawaNow. Your questions, along
              with the Qur’an verses, translations or tafsir fetched to answer them, are sent to Puter, which uses AI
              models from providers such as OpenAI to generate replies. Puter and those providers process this data under
              their own terms and privacy policies.
            </p>
            <div className="bg-muted p-6 rounded-2xl border border-border/50">
              <p className="font-bold text-foreground mb-4">Please keep in mind</p>
              <List>
                <li>Don’t share passwords, financial details, identity documents or other sensitive personal information in AI chats.</li>
                <li>AI answers can be wrong or incomplete and are not religious rulings. Verify important matters with qualified scholars.</li>
                <li>We do not use your chats to train AI models, and we don’t receive copies of them.</li>
              </List>
            </div>
          </section>

          <section className="space-y-6">
            <H3>5. Former accounts</H3>
            <p>
              Earlier versions of TilawaNow offered accounts, stored with our provider Supabase. Accounts have been
              discontinued. For a limited transition period, the <Link href="/import" className="underline text-foreground">Bring my data to this device</Link> page
              lets former account holders sign in once to copy their saved progress into their browser, after which they
              are signed out.
            </p>
            <p>
              When the transition period ends, we will delete the remaining account data. You can ask us to delete your
              former account data at any time before then by emailing <span className="font-mono">{CONTACT_EMAIL}</span> from
              the address you signed in with.
            </p>
          </section>

          <section className="space-y-6">
            <H3>6. Cookies</H3>
            <p>
              TilawaNow itself does not use cookies for tracking or advertising. Third-party services you choose to use,
              such as Puter (AI) or Razorpay (donations), may set their own cookies under their own policies.
            </p>
          </section>

          <section className="space-y-6">
            <H3>7. Religious activity</H3>
            <p>
              Using a Qur’an app can reveal religious interest or practice. This is one reason TilawaNow keeps your
              reading data on your device rather than on our servers. We do not use religious activity to profile,
              rank, target or discriminate against anyone.
            </p>
          </section>

          <section className="space-y-6">
            <H3>8. Your rights and choices</H3>
            <p>
              Because your personal data stays on your device, you can view, export or delete it yourself at any time from{" "}
              <Strong>Settings → Your data</Strong>. For information that reaches us (contact emails, donation records or
              former account data), you can ask us to access, correct or delete it, or object to how we use it, depending
              on the laws where you live. Email <span className="font-mono">{CONTACT_EMAIL}</span>. We may need to verify that
              the request comes from you.
            </p>
            <p>
              Where the GDPR applies, we process the limited information that reaches us on the basis of our legitimate
              interest in operating and securing the service, to respond to your requests, or to meet legal obligations
              such as payment records. We do not sell or share personal information for advertising, as those terms are
              defined under the CCPA and similar laws.
            </p>
          </section>

          <section className="space-y-6">
            <H3>9. Security</H3>
            <p>
              TilawaNow is served only over HTTPS, uses a strict Content Security Policy, and doesn’t hold your reading data
              on its servers. Data on your device is as secure as your device and browser, so keep them updated and
              protected. No system is perfectly secure, and we cannot guarantee absolute security.
            </p>
          </section>

          <section className="space-y-6">
            <H3>10. Children</H3>
            <p>
              TilawaNow can be used by people of all ages to read and listen to the Qur’an, and it doesn’t ask for personal
              information to do so. The AI features, messaging us and donations are intended for users aged 13 or older
              (or the minimum age in your country, if higher). If you believe a child has sent us personal information,
              contact us and we will delete it.
            </p>
          </section>

          <section className="space-y-6">
            <H3>11. International use</H3>
            <p>
              TilawaNow is run from India and can be used worldwide. The service providers listed above may process
              information in other countries, under their own safeguards.
            </p>
          </section>

          <section className="space-y-6">
            <H3>12. Changes to this policy</H3>
            <p>
              We may update this policy as TilawaNow changes. We will post the new version here and update the effective
              date, and show a notice in the app for significant changes.
            </p>
          </section>

          <section className="space-y-6">
            <H3>13. Contact</H3>
            <p>Questions or requests about privacy:</p>
            <div className="space-y-1 text-foreground/90">
              <p>WhatsApp: <a className="underline" href="https://wa.me/918848460715" target="_blank" rel="noopener noreferrer">+91 88484 60715</a></p>
              <p>Email: <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
              <p>Website: tilawanow.vercel.app · <Link href="/contact" className="underline">Contact</Link></p>
            </div>
          </section>

          <footer className="pt-24 border-t border-border mt-32 leading-relaxed opacity-60 text-xs">
            <p>See also our <Link href="/terms" className="underline">Terms &amp; Conditions</Link> and <Link href="/funding-policy" className="underline">Funding Policy</Link>.</p>
            <p className="mt-4">© {new Date().getFullYear()} TilawaNow Team</p>
          </footer>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
