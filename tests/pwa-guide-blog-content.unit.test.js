"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const article = require("../src/content/pwa-guide");
const {
  getArticleModule,
} = require("../src/content/adsense-blog-article-registry");
const {
  getInitialIndexingClassification,
} = require("../src/content/adsense-content-indexing");
const { POSTS } = require("../src/scripts/seed-adsense-blog-posts");
const { buildCreatePayload } = require("../src/scripts/create-adsense-blog");
const { buildIndexingUpdate } = require("../src/scripts/approve-blog-indexing");
const {
  buildTrustedEditorialReview,
} = require("../src/utils/blog-content-eligibility");

const COVER = "/images/blog/covers/what-is-pwa-how-hellorun-works.webp";
const publicFile = (url) =>
  path.join(__dirname, "..", "src", "public", url.slice(1));

test("PWA guide keeps its table and screenshots through sanitizing", () => {
  const { contentHtml, readingTime } = article.buildArticlePayload({
    coverImageUrl: COVER,
  });
  assert.match(
    contentHtml,
    /<div class="blog-table-scroll"[^>]*tabindex="0"><table>/,
  );
  assert.match(contentHtml, /<th scope="row">Installation<\/th>/);
  assert.doesNotMatch(contentHtml, /<h1|<script|\*\*|\]\(/);
  assert.ok(readingTime >= 7);

  const images = contentHtml.match(/<img [^>]*>/g);
  assert.equal(images.length, 3);
  for (const image of images) {
    assert.match(image, /alt="[^"]{20,}"/);
    assert.match(image, /width="\d+" height="\d+" loading="lazy"/);
    assert.ok(
      fs.existsSync(publicFile(image.match(/src="([^"]+)"/)[1])),
      image,
    );
  }
  assert.ok(fs.existsSync(publicFile(COVER)));
});

test("PWA guide keeps internal links in the same tab", () => {
  const { contentHtml } = article.buildArticlePayload({ coverImageUrl: COVER });
  assert.match(contentHtml, /<a href="\/events">/);
  assert.match(
    contentHtml,
    /<a href="https:\/\/hellorun\.online" rel="noopener noreferrer" target="_blank">/,
  );
});

test("PWA guide does not promise GPS tracking or offline submission", () => {
  const { contentText } = article.buildArticlePayload({ coverImageUrl: COVER });
  assert.match(contentText, /does not turn it into a GPS activity tracker/);
  assert.match(contentText, /does not automatically store or resubmit/);
});

test("PWA guide is registered once and can be published and indexed", () => {
  assert.equal(
    getArticleModule(article.CANONICAL_SLUG).ARTICLE,
    article.ARTICLE,
  );
  assert.equal(
    POSTS.filter((post) => post.slug === article.CANONICAL_SLUG).length,
    1,
  );
  assert.deepEqual(getInitialIndexingClassification(article.CANONICAL_SLUG), {
    contentRisk: "general",
    indexCandidate: true,
    plannedNoindex: false,
  });
  const payload = buildCreatePayload({
    slug: article.CANONICAL_SLUG,
    authorId: "0".repeat(24),
  });
  assert.equal(payload.status, "published");
  assert.doesNotThrow(() => buildTrustedEditorialReview(payload));
});

test("indexing approval needs a published post with a current review and evidence", () => {
  const payload = buildCreatePayload({
    slug: article.CANONICAL_SLUG,
    authorId: "0".repeat(24),
    confirmEditorialReview: true,
  });
  const input = { evidenceNote: "x".repeat(40), reviewerId: "0".repeat(24) };
  assert.equal(
    buildIndexingUpdate(payload, input).searchIndexingStatus,
    "index",
  );
  assert.throws(
    () => buildIndexingUpdate({ ...payload, status: "draft" }, input),
    /published article/,
  );
  assert.throws(
    () => buildIndexingUpdate({ ...payload, publicationReview: null }, input),
    /not indexable/,
  );
  assert.throws(
    () => buildIndexingUpdate(payload, { ...input, evidenceNote: "short" }),
    /Indexing evidence/,
  );
});
