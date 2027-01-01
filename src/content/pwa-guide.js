"use strict";

const { sanitizeHtml, htmlToPlainText } = require("../utils/sanitize");

const CANONICAL_SLUG = "what-is-pwa-how-hellorun-works";

const ARTICLE = Object.freeze({
  slug: CANONICAL_SLUG,
  title:
    "What Is a Progressive Web App (PWA)? How HelloRun Works Like a Mobile App",
  excerpt:
    "Learn how HelloRun uses Progressive Web App technology and how to install it on Android, iPhone, iPad, or desktop without an app store.",
  category: "General",
  tags: Object.freeze([
    "hellorun pwa",
    "progressive web app",
    "hellorun app",
    "install hellorun",
    "running event app",
  ]),
  seoTitle: "HelloRun PWA: Install HelloRun Without an App Store",
  seoDescription:
    "Learn how HelloRun uses Progressive Web App technology and how to install it on Android, iPhone, iPad, or desktop without an app store.",
  coverImageAlt:
    "HelloRun in Your Pocket, no app store download required, beside a phone showing the HelloRun home page",
});

// The default sanitizer drops tables and images, so this article widens the allowlist.
const SANITIZE_OPTIONS = Object.freeze({
  allowedTags: [
    ...["p", "br", "strong", "em", "ul", "ol", "li", "h2", "h3", "a", "div"],
    ...[
      "table",
      "thead",
      "tbody",
      "tr",
      "th",
      "td",
      "figure",
      "figcaption",
      "img",
    ],
  ],
  allowedAttributes: {
    div: ["class", "role", "aria-label", "tabindex"],
    th: ["scope"],
    img: ["src", "alt", "width", "height", "loading"],
  },
  // Internal links stay in the same tab, so an installed app does not open a second window.
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: attribs.href.startsWith("/")
        ? { href: attribs.href }
        : { href: attribs.href, rel: "noopener noreferrer", target: "_blank" },
    }),
  },
});

const RAW_CONTENT_HTML = `
<p>Did you know that you can install HelloRun on your smartphone, tablet, or computer without downloading it from the Google Play Store or Apple App Store?</p>
<p>HelloRun uses Progressive Web App (PWA) technology to make discovering running events, joining challenges, tracking your progress, and organizing events more accessible across different devices.</p>
<p>Whether you are a recreational runner, a marathon participant, or a running event organizer, you can access HelloRun directly from your home screen.</p>
<h2>What Is a Progressive Web App?</h2>
<p>A Progressive Web App, commonly called a PWA, is a web application that uses modern browser technologies to provide an experience similar to a traditional mobile or desktop application.</p>
<p>Unlike conventional mobile applications that are typically distributed through app stores, a PWA can be accessed and installed directly through a compatible web browser.</p>
<p>PWAs combine the accessibility of websites with features commonly found in installed applications, such as:</p>
<ul>
<li>Home screen installation</li>
<li>Dedicated application windows</li>
<li>Responsive layouts</li>
<li>Local caching of selected resources</li>
<li>Automatic update detection</li>
<li>Limited or full offline capabilities, depending on the implementation</li>
</ul>
<p>Not all PWAs offer the same features. Developers can choose which capabilities to implement based on the purpose and requirements of their platform.</p>
<figure><img src="/images/blog/pwa-guide/website-desktop.webp" alt="HelloRun home page in a desktop-width browser window, showing the View Events button and an active running challenge" width="1200" height="750" loading="lazy"><figcaption>The HelloRun website at desktop width (browser capture, January 2027). The same site is what you install.</figcaption></figure>
<h2>Why Does HelloRun Use PWA Technology?</h2>
<p>Running should be accessible. The technology you use to participate in running events should be accessible, too.</p>
<p>HelloRun adopts PWA technology to provide runners and event organizers with a consistent experience without requiring separate applications for every operating system.</p>
<h3>1. No app store download required</h3>
<p>You do not need to search for HelloRun in an app store.</p>
<p>Simply visit <a href="https://hellorun.online">hellorun.online</a> using your browser and install the application on a compatible device.</p>
<p>You can also continue using HelloRun directly through your browser without installing anything.</p>
<h3>2. Access HelloRun across multiple devices</h3>
<p>HelloRun is designed to work across different devices, including Android smartphones, iPhones, iPads and tablets, Windows computers, macOS computers, and Linux computers.</p>
<p>Installation availability depends on your device, operating system, and browser. You can use the same HelloRun account across your supported devices.</p>
<h3>3. Convenient access to your running activities</h3>
<p>Instead of opening your browser and typing the website address every time, you can launch HelloRun directly from your home screen.</p>
<p>This makes it easier to check your progress, submit activity proofs, discover events, and view your results.</p>
<h3>4. Reduced unnecessary data downloads</h3>
<p>HelloRun can store selected website resources locally on your device. These resources may include images, icons, stylesheets, and application scripts.</p>
<p>By reusing previously downloaded resources, HelloRun can reduce unnecessary downloads and improve loading performance during subsequent visits.</p>
<p>Actual performance and data usage depend on your device, browser, connection, and available cache.</p>
<h3>5. Easier access to platform improvements</h3>
<p>HelloRun continues to develop features for runners and event organizers.</p>
<p>Since the installed application uses the web platform, many improvements become available without requiring you to manually download a new application package from an app store.</p>
<p>When a new service worker version becomes available, HelloRun can notify you and let you choose when to refresh the application.</p>
<h3>6. Consistent experience for runners and organizers</h3>
<p>HelloRun maintains a shared web application across supported devices.</p>
<p>This approach allows the development team to focus on improving event management, activity proof validation, accessibility, analytics, and the overall user experience.</p>
<h2>How Does PWA Technology Work in HelloRun?</h2>
<h3>Web App Manifest</h3>
<p>The web app manifest provides information about HelloRun to your browser. It helps define the application's identity and appearance when installed, including its name, icons, and launch behavior.</p>
<p>When you install HelloRun, your device uses this information to present the application on your home screen or application launcher.</p>
<h3>Service Worker</h3>
<p>A service worker is a script that operates separately from the main webpage.</p>
<p>HelloRun uses a service worker to manage selected cached resources, detect application updates, and display an offline fallback page when a page cannot connect to the server.</p>
<p>It does not automatically store or resubmit your running activities, payments, or event registrations when you lose your connection.</p>
<h3>Smart Caching</h3>
<p>HelloRun uses a selective caching strategy. Instead of storing every page and every piece of information on your device, HelloRun focuses on reusable website resources.</p>
<p>Information that changes frequently, such as event registrations, activity proof approval statuses, payments, and leaderboard results, is requested from the server.</p>
<p>This helps ensure that the application retrieves current information rather than relying on potentially outdated service-worker copies.</p>
<h3>Secure Connection</h3>
<p>HelloRun uses HTTPS to establish an encrypted connection between your browser and the platform. HTTPS also provides the secure environment required by technologies such as service workers.</p>
<h3>Responsive Design</h3>
<p>HelloRun adjusts its interface to different screen sizes. You can access the platform using your smartphone after a run or use a larger computer screen when managing events and reviewing participant records.</p>
<h2>How to Install HelloRun on Android</h2>
<p>You can install HelloRun using Google Chrome or another compatible browser.</p>
<ol>
<li>Open your web browser.</li>
<li>Visit hellorun.online.</li>
<li>Select Install HelloRun when the option becomes available.</li>
<li>Confirm the installation.</li>
<li>Open HelloRun from your home screen or application launcher.</li>
</ol>
<p>If the installation option does not appear on the website, check your browser menu for an Install App or Add to Home Screen option.</p>
<figure><img src="/images/blog/pwa-guide/website-phone.webp" alt="HelloRun home page at phone width with View Events and Sign Up Free buttons" width="600" height="1022" loading="lazy"><figcaption>The HelloRun website at phone width (responsive browser capture, not an Android system screenshot).</figcaption></figure>
<h2>How to Install HelloRun on iPhone or iPad</h2>
<p>You can install HelloRun using Safari.</p>
<ol>
<li>Open Safari.</li>
<li>Visit hellorun.online.</li>
<li>Open the Share menu.</li>
<li>Select Add to Home Screen. If you don't see it, scroll to the bottom of the list, tap Edit Actions, and add it.</li>
<li>Enable Open as Web App if the option appears.</li>
<li>Tap Add.</li>
</ol>
<p>The HelloRun icon will appear on your home screen. You can now launch HelloRun without manually opening Safari and entering the website address.</p>
<figure><img src="/images/blog/pwa-guide/iphone-install-guidance.webp" alt="HelloRun dialog titled Install HelloRun listing three steps: open the Share menu, choose Add to Home Screen, and tap Add" width="600" height="1022" loading="lazy"><figcaption>HelloRun's own install instructions on an iPhone-sized browser (emulated capture). Apple's Share menu looks different and varies by iOS version.</figcaption></figure>
<h2>How to Install HelloRun on Your Computer</h2>
<p>HelloRun can also be installed on computers using compatible browsers such as Google Chrome and Microsoft Edge.</p>
<ol>
<li>Open your preferred compatible browser.</li>
<li>Visit hellorun.online.</li>
<li>Look for the installation icon in the address bar or the Install HelloRun option.</li>
<li>Confirm the installation.</li>
<li>Launch HelloRun from your desktop or application launcher.</li>
</ol>
<p>HelloRun can open in a dedicated application window, providing an experience similar to a desktop application.</p>
<h2>What Can You Do With the HelloRun App?</h2>
<p>Installing HelloRun gives you convenient access to the same running event management platform available through your browser.</p>
<h3>For runners</h3>
<ul>
<li><a href="/events">Discover running events</a>.</li>
<li>Register for virtual, onsite, and hybrid events.</li>
<li>Join monthly and annual running challenges.</li>
<li>Submit running activity proofs.</li>
<li>Track your accumulated distance and progress.</li>
<li>View <a href="/leaderboard">event leaderboards</a> and results.</li>
<li>Monitor activity proof approval statuses.</li>
<li>Access available digital badges and completion certificates.</li>
</ul>
<h3>For event organizers</h3>
<ul>
<li><a href="/signup?role=organiser">Apply as an organizer</a>, then create and manage running events.</li>
<li>Manage participant registrations.</li>
<li>Review submitted running activity proofs.</li>
<li>Monitor event participation.</li>
<li>Access event analytics and reports.</li>
<li>Manage event results.</li>
<li>Distribute available digital recognition and completion certificates.</li>
</ul>
<p>Available features depend on your account permissions and the configuration of each event.</p>
<h2>Can HelloRun Work Without an Internet Connection?</h2>
<p>HelloRun provides limited offline support.</p>
<p>When your device loses its internet connection, HelloRun can display an offline page explaining that a connection is required.</p>
<p>Most core features require an active internet connection, including signing in, registering for events, submitting activity or payment proofs, checking updated leaderboards, reviewing participant submissions, and accessing current event information.</p>
<p>HelloRun intentionally avoids caching personalized pages and API responses through its service worker. Your registrations, results, and activity records need to reflect information from the platform's server.</p>
<p>If you are running somewhere with limited mobile connectivity, you can record your activity using your preferred running watch or fitness tracking application and submit your activity proof to HelloRun once you reconnect.</p>
<h2>Is HelloRun a GPS Running Tracker?</h2>
<p>HelloRun is primarily a running event management and activity validation platform.</p>
<p>Installing HelloRun as a PWA does not turn it into a GPS activity tracker.</p>
<p>You can continue using your preferred running watch or fitness application to record your runs.</p>
<p>HelloRun helps you participate in running events, submit activity records, monitor your progress, and receive recognition for your achievements.</p>
<h2>How Is a PWA Different From a Traditional Mobile App?</h2>
<div class="blog-table-scroll" role="region" aria-label="HelloRun PWA and native app comparison" tabindex="0"><table><thead><tr><th scope="col">Feature</th><th scope="col">HelloRun PWA</th><th scope="col">Traditional Native App</th></tr></thead><tbody>
<tr><th scope="row">Installation</th><td>Through a compatible browser</td><td>Usually through an app store</td></tr>
<tr><th scope="row">Website access</th><td>Available without installation</td><td>Depends on the application</td></tr>
<tr><th scope="row">Updates</th><td>Delivered through the web platform</td><td>Often through an app store</td></tr>
<tr><th scope="row">Device compatibility</th><td>Multiple supported operating systems</td><td>Depends on available app versions</td></tr>
<tr><th scope="row">Storage</th><td>Uses browser-managed application storage</td><td>Uses installed application storage</td></tr>
<tr><th scope="row">Offline capabilities</th><td>Limited to implemented features</td><td>Depends on the application</td></tr>
<tr><th scope="row">Home screen access</th><td>Available</td><td>Available</td></tr>
</tbody></table></div>
<p>Both approaches have advantages. HelloRun currently uses PWA technology to prioritize accessibility, cross-platform compatibility, and ease of maintenance.</p>
<h2>Frequently Asked Questions</h2>
<h3>Is the HelloRun PWA free to install?</h3>
<p>Yes. Installing HelloRun does not require an installation fee. Individual running events, merchandise, or other platform services may have separate fees.</p>
<h3>Do I need to create another account after installing HelloRun?</h3>
<p>No. You can sign in using your existing HelloRun account.</p>
<h3>Will installing HelloRun delete my previous running records?</h3>
<p>No. Your submitted running records are associated with your HelloRun account on the platform.</p>
<h3>Why can't I see the Install HelloRun button?</h3>
<p>Your browser may not support the installation method used by HelloRun, or the application may already be installed.</p>
<p>If you opened HelloRun through Facebook or Instagram, try opening the website directly in Chrome or Safari.</p>
<h3>Do I need to update HelloRun manually?</h3>
<p>You do not need to visit an app store to download new versions. HelloRun delivers improvements through its web platform and may notify you when a new application version is available.</p>
<h3>Can I uninstall HelloRun?</h3>
<p>Yes. You can remove the installed application through your device's application management options.</p>
<p>Uninstalling HelloRun does not automatically delete your HelloRun account or running records stored on the platform.</p>
<h3>Can I use HelloRun without installing it?</h3>
<p>Yes. Installation is optional. You can continue accessing all available web features through your browser.</p>
<h2>Make HelloRun Part of Your Running Routine</h2>
<p>Whether you are joining your first virtual running challenge, preparing for a marathon, tracking your annual distance, or organizing a running event, HelloRun makes its platform accessible through the devices you already use.</p>
<p>No mandatory app store download. No separate account for every device.</p>
<p>Visit <a href="https://hellorun.online">hellorun.online</a>, install HelloRun on your compatible device, and start exploring your next running challenge.</p>
<p>Run anywhere. Track every finish.</p>
<h2>Official sources and further reading</h2>
<ul>
<li><a href="https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps">MDN: Progressive Web Apps</a></li>
<li><a href="https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable">MDN: Making PWAs installable</a></li>
<li><a href="https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation">MDN: Offline and background operation</a></li>
<li><a href="https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/ios">Apple Support: Bookmark a website or turn it into a web app on iPhone</a></li>
</ul>
`;

const REQUIRED_HEADINGS = Object.freeze([
  "What Is a Progressive Web App?",
  "Why Does HelloRun Use PWA Technology?",
  "How Does PWA Technology Work in HelloRun?",
  "How to Install HelloRun on Android",
  "How to Install HelloRun on iPhone or iPad",
  "How to Install HelloRun on Your Computer",
  "What Can You Do With the HelloRun App?",
  "Can HelloRun Work Without an Internet Connection?",
  "Is HelloRun a GPS Running Tracker?",
  "How Is a PWA Different From a Traditional Mobile App?",
  "Frequently Asked Questions",
  "Make HelloRun Part of Your Running Routine",
  "Official sources and further reading",
]);

const REQUIRED_LINKS = Object.freeze([
  'href="https://hellorun.online"',
  'href="/events"',
  'href="/leaderboard"',
  'href="/signup?role=organiser"',
]);

function buildArticlePayload({ coverImageUrl } = {}) {
  const contentHtml = sanitizeHtml(RAW_CONTENT_HTML, SANITIZE_OPTIONS);
  const contentText = htmlToPlainText(contentHtml);
  const wordCount = contentText.split(/\s+/).filter(Boolean).length;
  const payload = {
    title: ARTICLE.title,
    excerpt: ARTICLE.excerpt,
    contentHtml,
    contentText,
    contentRaw: contentText,
    category: ARTICLE.category,
    customCategory: "",
    tags: [...ARTICLE.tags],
    readingTime: Math.ceil(wordCount / 180),
    seoTitle: ARTICLE.seoTitle,
    seoDescription: ARTICLE.seoDescription,
    coverImageAlt: ARTICLE.coverImageAlt,
    ogImageUrl: String(coverImageUrl || "").trim(),
    contentBlocks: [],
  };
  validateArticlePayload(payload);
  return payload;
}

function validateArticlePayload(payload) {
  const errors = [];
  const words = String(payload.contentText || "")
    .split(/\s+/)
    .filter(Boolean).length;
  if (words < 1200 || words > 2500)
    errors.push("article must contain 1200-2500 words");
  if (!payload.ogImageUrl) errors.push("an existing cover image is required");
  for (const heading of REQUIRED_HEADINGS) {
    if (!payload.contentHtml.includes(`<h2>${heading}</h2>`))
      errors.push(`missing heading: ${heading}`);
  }
  for (const link of REQUIRED_LINKS) {
    if (!payload.contentHtml.includes(link))
      errors.push(`missing link: ${link}`);
  }
  if (errors.length) throw new Error(errors.join("; "));
}

module.exports = {
  ARTICLE,
  CANONICAL_SLUG,
  RAW_CONTENT_HTML,
  REQUIRED_HEADINGS,
  REQUIRED_LINKS,
  buildArticlePayload,
  validateArticlePayload,
};
