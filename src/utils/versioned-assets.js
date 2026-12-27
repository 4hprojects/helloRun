'use strict';

/*
 * Cloudflare and browsers keep CSS and JavaScript for a day. Adding the deployed version to each
 * address makes a deploy take effect on the next page load. Doing it on the finished HTML covers
 * every view, so a new link cannot be left out.
 */

const ejs = require('ejs');

// A script element is matched whole, so text inside an inline script is never read as a tag.
const ASSET_ELEMENTS = /(<script\b[^>]*>)([\s\S]*?<\/script\s*>)|<link\b[^>]*>/gi;
const LOCAL_ASSET = /(\s(?:href|src)=")(\/(?:css|js)\/[^"?#]+)(?=")/i;

function addAssetVersions(html, version) {
  const query = `?v=${encodeURIComponent(version)}`;
  const addVersion = (tag) => tag.replace(LOCAL_ASSET, (_match, attribute, address) => `${attribute}${address}${query}`);
  return html.replace(ASSET_ELEMENTS, (element, scriptTag, scriptRest) => (
    scriptTag ? addVersion(scriptTag) + scriptRest : addVersion(element)
  ));
}

/** An Express view engine: EJS, with versioned asset addresses in the result. */
function createVersionedEjsEngine(version) {
  return (filePath, options, callback) => {
    ejs.renderFile(filePath, options, (error, html) => (
      error ? callback(error) : callback(null, addAssetVersions(html, version))
    ));
  };
}

module.exports = { addAssetVersions, createVersionedEjsEngine };
