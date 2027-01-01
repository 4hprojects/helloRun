"use strict";

require("dotenv").config();

/*
 * Records the search-indexing review for one published article that is already an index
 * candidate. The admin review screen can only do this while a post is pending.
 *
 *   node src/scripts/approve-blog-indexing.js <slug> --evidence "<note>" [--apply]
 *
 * Dry run unless --apply.
 */

const mongoose = require("mongoose");
const Blog = require("../models/Blog");
const User = require("../models/User");
const {
  INDEX_CANDIDATE_SLUGS,
} = require("../content/adsense-content-indexing");
const { EDITORIAL_TEAM_EMAIL } = require("../utils/blog-author");
const {
  buildIndexingDecision,
  isSearchIndexableBlog,
} = require("../utils/blog-indexing");

function buildIndexingUpdate(
  post,
  { evidenceNote, reviewerId, now = new Date() },
) {
  if (!post || post.status !== "published" || post.isDeleted)
    throw new Error("A published article is required.");
  if (!INDEX_CANDIDATE_SLUGS.includes(post.slug))
    throw new Error(`Not an index candidate: ${post.slug}`);
  const update = buildIndexingDecision({
    reviewData: post,
    reviewInput: {
      searchIndexingApproved: true,
      valueBasis: "first_party_platform",
      evidenceNote,
    },
    actorId: reviewerId,
    reviewedAt: now,
  });
  if (!isSearchIndexableBlog({ ...post, ...update })) {
    throw new Error(
      "Article is still not indexable: its eligibility or publication review is not current.",
    );
  }
  return update;
}

async function main(argv = process.argv.slice(2)) {
  const slug = argv[0];
  const evidenceNote = argv[argv.indexOf("--evidence") + 1];
  if (!slug || !argv.includes("--evidence"))
    throw new Error('Usage: <slug> --evidence "<note>" [--apply]');
  const apply = argv.includes("--apply");
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");

  await mongoose.connect(
    process.env.MONGODB_URI,
    apply ? {} : { autoIndex: false, autoCreate: false },
  );
  try {
    const reviewer = await User.findOne({
      email: EDITORIAL_TEAM_EMAIL,
      role: "admin",
    })
      .select("_id")
      .lean();
    if (!reviewer) throw new Error("Editorial admin account not found.");
    const post = await Blog.findOne({ slug }).lean();
    const update = buildIndexingUpdate(post, {
      evidenceNote,
      reviewerId: reviewer._id,
    });
    if (apply) {
      const result = await Blog.updateOne(
        { _id: post._id, updatedAt: post.updatedAt },
        { $set: update },
      );
      if (result.modifiedCount !== 1)
        throw new Error("Article changed during the review. Run again.");
    }
    console.log(
      JSON.stringify(
        {
          mode: apply ? "apply" : "dry-run",
          id: String(post._id),
          slug,
          indexing: "index",
        },
        null,
        2,
      ),
    );
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`${error.name}: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { buildIndexingUpdate };
