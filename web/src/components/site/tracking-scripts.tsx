import Script from "next/script";
import { ALLOW_INDEXING, getSiteInfo } from "@/lib/site-info";

/*
  Visitor counting and ad pixels from Admin › Settings › Extra. They only load on the live site
  (NEXT_PUBLIC_ALLOW_INDEXING=true), so previews and staging don't count as visits.
  The API already checks each ID's format; they are checked again here before going into a script,
  so a bad value can never become code on the page.
*/

const FORMATS = {
  googleAnalytics: /^G-[A-Z0-9]{4,20}$/,
  tagManager: /^GTM-[A-Z0-9]{4,20}$/,
  metaPixel: /^[0-9]{6,20}$/,
  tiktokPixel: /^[A-Z0-9]{8,30}$/,
  clarity: /^[a-z0-9]{6,20}$/,
} as const;

function valid(key: keyof typeof FORMATS, value: string | null): string | null {
  return value && FORMATS[key].test(value) ? value : null;
}

export async function TrackingScripts() {
  if (!ALLOW_INDEXING) return null;
  const { tracking } = await getSiteInfo();
  const ga = valid("googleAnalytics", tracking.googleAnalytics);
  const gtm = valid("tagManager", tracking.tagManager);
  const meta = valid("metaPixel", tracking.metaPixel);
  const tiktok = valid("tiktokPixel", tracking.tiktokPixel);
  const clarity = valid("clarity", tracking.clarity);

  return (
    <>
      {ga ? (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
          <Script id="google-analytics" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("js",new Date());gtag("config","${ga}");`}
          </Script>
        </>
      ) : null}
      {gtm ? (
        <Script id="google-tag-manager" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({"gtm.start":new Date().getTime(),event:"gtm.js"});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!="dataLayer"?"&l="+l:"";j.async=true;j.src="https://www.googletagmanager.com/gtm.js?id="+i+dl;f.parentNode.insertBefore(j,f);})(window,document,"script","dataLayer","${gtm}");`}
        </Script>
      ) : null}
      {meta ? (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");fbq("init","${meta}");fbq("track","PageView");`}
        </Script>
      ) : null}
      {tiktok ? (
        <Script id="tiktok-pixel" strategy="afterInteractive">
          {`!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=i;ttq._t=ttq._t||{};ttq._t[e]=+new Date;ttq._o=ttq._o||{};ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript";o.async=!0;o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load("${tiktok}");ttq.page();}(window,document,"ttq");`}
        </Script>
      ) : null}
      {clarity ? (
        <Script id="microsoft-clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${clarity}");`}
        </Script>
      ) : null}
    </>
  );
}
