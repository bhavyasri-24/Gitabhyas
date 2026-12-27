import { PublicChrome, onNav } from './PublicChrome'
import { CONTACT_TOPICS, PUBLIC_BUSINESS } from './siteBusiness'
import './PublicPages.css'

export function PublicContactPage() {
  return (
    <PublicChrome active="contact">
      <div className="store-main">
        <section className="store-section store-section--lead">
          <h1 className="store-page-title">Contact us</h1>
          <p className="store-section-lead">
            {PUBLIC_BUSINESS.name} is operated from {PUBLIC_BUSINESS.country}. Reach out for account,
            billing, or product support—we are happy to help practitioners and subscribers.
          </p>
        </section>

        <section className="store-section">
          <h2>Get in touch</h2>
          <div className="store-contact-cards">
            <article className="store-contact-card">
              <h3>Email</h3>
              <p>
                <a href={`mailto:${PUBLIC_BUSINESS.email}`}>{PUBLIC_BUSINESS.email}</a>
              </p>
              <p className="store-contact-meta">Primary support channel</p>
            </article>
            <article className="store-contact-card">
              <h3>Support hours</h3>
              <p>{PUBLIC_BUSINESS.supportHours}</p>
              <p className="store-contact-meta">{PUBLIC_BUSINESS.responseTime}</p>
            </article>
            {PUBLIC_BUSINESS.phone ? (
              <article className="store-contact-card">
                <h3>Phone</h3>
                <p>
                  <a href={`tel:${PUBLIC_BUSINESS.phone}`}>{PUBLIC_BUSINESS.phone}</a>
                </p>
                <p className="store-contact-meta">Business enquiries</p>
              </article>
            ) : null}
          </div>
        </section>

        <section className="store-section">
          <h2>What can we help with?</h2>
          <div className="store-how store-how--contact">
            {CONTACT_TOPICS.map((t) => (
              <article key={t.title}>
                <h3>{t.title}</h3>
                <p>{t.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="store-section">
          <h2>Useful links</h2>
          <p className="store-section-lead">
            Pricing and policies are on our public site—you do not need to sign in to read them.
          </p>
          <ul className="store-contact-links">
            <li>
              <a href="/plans" onClick={onNav('/plans')}>
                Plans &amp; pricing
              </a>
            </li>
            <li>
              <a href="/terms#refunds" onClick={onNav('/terms#refunds')}>
                Cancellation &amp; refunds
              </a>
            </li>
            <li>
              <a href="/terms" onClick={onNav('/terms')}>
                Terms of use
              </a>
            </li>
            <li>
              <a href="/privacy" onClick={onNav('/privacy')}>
                Privacy policy
              </a>
            </li>
          </ul>
        </section>

        <section className="store-section store-contact-about">
          <h2>About {PUBLIC_BUSINESS.name}</h2>
          <p className="store-section-lead">{PUBLIC_BUSINESS.serviceLine}</p>
          <p className="store-contact-meta">{PUBLIC_BUSINESS.otpNote}</p>
        </section>
      </div>
    </PublicChrome>
  )
}