import Script from "next/script";

/**
 * Google Analytics 4 (SEO masterplan §12), loaded only when NEXT_PUBLIC_GA_MEASUREMENT_ID is set, so nothing is
 * tracked until Rentife decides to. Events: `get_started` (any "Book a setup" link), `sign_up_start` (links to
 * /signup), `generate_lead` (setup request sent, fired by the form) and `sign_up` (account created).
 * Ads storage stays denied; only analytics measurement is used.
 */
export function Analytics() {
  const id = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  if (!id || !/^G-[A-Z0-9]{4,20}$/.test(id)) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
      <Script id="ga4" strategy="afterInteractive">{`
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        window.gtag = gtag;
        gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
        gtag('js', new Date());
        gtag('config', '${id}');
        document.addEventListener('click', function (e) {
          var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
          if (!a) return;
          var href = a.getAttribute('href') || '';
          if (href.indexOf('/book-setup') === 0) gtag('event', 'get_started', { link_location: location.pathname });
          else if (href.indexOf('/signup') === 0) gtag('event', 'sign_up_start', { link_location: location.pathname });
        }, true);
      `}</Script>
    </>
  );
}
