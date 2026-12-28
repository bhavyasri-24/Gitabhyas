import type { ReactNode } from 'react'
import { isAuthEnabled } from '../../api/config'
import { useAuth } from '../auth/AuthContext'
import { navigate } from '../../lib/navigate'
import { PublicChrome, onNav } from './PublicChrome'
import './PublicPages.css'

const SUPPORT_EMAIL = 'gitabhyas@gmail.com'

function LegalShell({
  title,
  updated,
  active,
  children,
}: {
  title: string
  updated: string
  active: 'terms' | 'privacy'
  children: ReactNode
}) {
  const { accessToken } = useAuth()
  const backToPractice = isAuthEnabled() && Boolean(accessToken)
  const backHref = backToPractice ? '/practice' : '/'
  const backLabel = backToPractice ? '← Practice' : '← Home'

  return (
    <PublicChrome active={active}>
      <article className="legal">
        <p className="legal-back">
          <a
            href={backHref}
            onClick={(ev) => {
              ev.preventDefault()
              navigate(backHref)
            }}
          >
            {backLabel}
          </a>
        </p>
        <h1>{title}</h1>
        <p className="legal-updated">Effective and last updated: {updated}</p>
        {children}
      </article>
    </PublicChrome>
  )
}

export function PrivacyPage() {
  return (
    <LegalShell title="Privacy policy" updated="24 December 2026" active="privacy">
      <p>
        Gitabhyas (&ldquo;we&rdquo;) runs a Bhagavad Gita recitation-practice website and app. This
        policy describes the personal information we collect, how we use it, and how you can contact
        us. We follow applicable Indian privacy law, including the Digital Personal Data Protection
        Act, 2023, where it applies to you.
      </p>

      <h2 id="collect">1. Information we collect</h2>
      <ul>
        <li>
          <strong>Account:</strong> mobile number, password (stored in a form we cannot read back),
          and optional profile details such as name, date of birth, and state or union territory.
        </li>
        <li>
          <strong>Practice:</strong> your plan (Free, Plus, Pro, Premium), subscription dates, and
          language preference for verses.
        </li>
        <li>
          <strong>Payments:</strong> if you subscribe, we keep which plan you paid for, the amount,
          and the date. We do not store your full card number or UPI PIN on Gitabhyas.
        </li>
        <li>
          <strong>Support:</strong> messages you send us by email, including your contact details.
        </li>
      </ul>
      <p>We do not sell your personal information. We do not show third-party ads on Gitabhyas.</p>

      <h2 id="use">2. How we use information</h2>
      <ul>
        <li>Create your account, keep you signed in, and reset your password when you ask.</li>
        <li>Run practice and apply the chapters and features included in your plan.</li>
        <li>Process subscriptions and keep records we need for tax and customer support.</li>
        <li>Reply to questions and complaints you send to {SUPPORT_EMAIL}.</li>
        <li>Protect the service from misuse and comply with law when required.</li>
      </ul>

      <h2 id="share">3. Sharing</h2>
      <p>
        We do not sell your personal information. We share it only when needed to provide Gitabhyas to
        you (for example to complete a subscription you asked for) or when Indian law requires
        disclosure, or to protect users and the service.
      </p>

      <h2 id="retain">4. How long we keep it</h2>
      <p>
        We keep account information while your account exists. Payment records may be kept longer
        where Indian law requires. One-time login codes are deleted after they are used or expire.
      </p>

      <h2 id="security">5. Security</h2>
      <p>
        We use reasonable safeguards to protect your information. No online service is completely
        secure—please use a password you do not reuse elsewhere.
      </p>

      <h2 id="rights">6. Your choices</h2>
      <ul>
        <li>View or update optional profile details in the app after you sign in.</li>
        <li>
          Email {SUPPORT_EMAIL} to ask for access, correction, or deletion of your account. We may
          need to verify your identity. Some records (for example past payments) may need to be kept
          by law.
        </li>
      </ul>

      <h2 id="children">7. Children</h2>
      <p>
        Paid subscriptions are for users 18 and older. A parent or guardian may supervise a
        younger learner on a family account.
      </p>

      <h2 id="cookies">8. Staying signed in</h2>
      <p>
        We use a small amount of storage on your device so you do not have to sign in on every visit.
        Gitabhyas does not show third-party ads or use ad-tracking cookies.
      </p>

      <h2 id="contact">9. Contact and grievance</h2>
      <p>
        For privacy questions, account help, or complaints under Indian law, email{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Include your registered mobile
        number and a clear description of your request. We will try to respond within a reasonable
        time—typically within 30 days for grievances unless the law allows longer.
      </p>
      <p>
        See also our{' '}
        <a href="/terms" onClick={onNav('/terms')}>
          Terms of use
        </a>
        .
      </p>
    </LegalShell>
  )
}

export function TermsPage() {
  return (
    <LegalShell title="Terms of use" updated="24 December 2026" active="terms">
      <p>
        By using Gitabhyas you agree to these terms. If you do not agree, please do not create an
        account or pay for a plan. Our{' '}
        <a href="/privacy" onClick={onNav('/privacy')}>
          Privacy policy
        </a>{' '}
        explains how we handle personal information.
      </p>

      <h2 id="service">1. What Gitabhyas is</h2>
      <p>
        Gitabhyas is a recitation-practice tool for the Bhagavad Gita. It is not a religious
        authority, school, or exam board, and it is not a substitute for a teacher. Verse text is
        offered for personal practice only.
      </p>

      <h2 id="eligibility">2. Who may use it</h2>
      <ul>
        <li>You need a mobile number you control to register.</li>
        <li>You must be 18 or older to purchase Plus, Pro, or Premium.</li>
        <li>One account per person. Keep your login details private.</li>
      </ul>

      <h2 id="account">3. Your account</h2>
      <ul>
        <li>You are responsible for activity on your account and for keeping your password safe.</li>
        <li>We may limit or close accounts that misuse the service or break these terms.</li>
      </ul>

      <h2 id="plans">4. Plans</h2>
      <p>Monthly prices in Indian rupees (before any tax shown at checkout):</p>
      <ul>
        <li>
          <strong>Free (₹0):</strong> chapters 1–5 with Ask, Next word, and Show.
        </li>
        <li>
          <strong>Plus (₹20):</strong> Free, plus chapters 1–18.
        </li>
        <li>
          <strong>Pro (₹50):</strong> Plus, plus practice by speaker and similar-sounding ślokas.
        </li>
        <li>
          <strong>Premium (₹80):</strong> Pro, plus Ask by śloka number.
        </li>
      </ul>
      <p>
        What you see in the app after you subscribe is what your plan includes. We may change plans
        or prices for the future with notice on this site; a period you have already paid for
        continues on the terms that applied when you paid.
      </p>

      <h2 id="payments">5. Payments</h2>
      <ul>
        <li>Subscribe to a paid plan from the app while you are signed in.</li>
        <li>Each successful payment gives you one month of access unless we show a different period.</li>
        <li>If payment does not go through, the paid plan is not activated.</li>
        <li>Any tax or fee shown before you pay is part of the total you confirm.</li>
      </ul>

      <h2 id="refunds">6. Cancellation and refunds</h2>
      <ul>
        <li>
          You may cancel a paid plan so it does not renew. You keep paid features until the end of
          the current paid period, then your account returns to Free.
        </li>
        <li>
          Paid access is digital and available as soon as payment succeeds. We generally do not
          refund a month already unlocked, except where Indian law requires a refund or where you
          paid but did not receive the plan—in that case contact{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> and we will fix access or refund as
          appropriate.
        </li>
        <li>
          For billing mistakes or duplicate charges, email {SUPPORT_EMAIL} with your registered
          number and purchase date.
        </li>
      </ul>

      <h2 id="content">7. Content</h2>
      <p>
        The Bhagavad Gita is a traditional text. Gitabhyas&apos;s app design and practice features
        belong to us or our licensors. You may use the service for personal practice only—not to copy
        or resell the service or bulk-download verses.
      </p>

      <h2 id="acceptable">8. Acceptable use</h2>
      <p>
        Do not misuse login, payments, or the verse content. Do not harm the service or other users.
        Do not use Gitabhyas for anything unlawful in India.
      </p>

      <h2 id="availability">9. Availability</h2>
      <p>
        We try to keep Gitabhyas available but do not guarantee uninterrupted access. Maintenance
        or events outside our control may cause short outages.
      </p>

      <h2 id="liability">10. Liability</h2>
      <p>
        Gitabhyas is provided for personal practice &ldquo;as is.&rdquo; We are not responsible for
        spiritual, academic, or exam results. Where Indian law allows, our total liability for a paid
        period is limited to the amount you paid for that period.
      </p>

      <h2 id="law">11. Law</h2>
      <p>
        These terms are governed by the laws of India. Disputes are subject to courts in India,
        without prejudice to consumer rights that apply to you.
      </p>

      <h2 id="changes">12. Changes</h2>
      <p>
        We may update these terms. The date at the top shows when they were last revised. Continued
        use after an update means you accept the new terms for future use.
      </p>

      <h2 id="contact">13. Contact</h2>
      <p>
        Support, billing, and complaints:{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Please include your registered
        mobile number.
      </p>
    </LegalShell>
  )
}