// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { UPLOADS_URL_PREFIX } from '../uploads/uploads.constants';

// Day 13: HELMET = a set of HTTP response headers that tell the browser to
// be stricter with our responses. A few of them:
// - X-Content-Type-Options: nosniff   never guess a file type (a "photo"
//                                     cannot be run as a script)
// - Content-Security-Policy           which scripts/styles/images a page may
//                                     load (protects the Swagger page)
// - X-Frame-Options / frame-ancestors who may show us inside an <iframe>
//                                     (stops "clickjacking")
// - Strict-Transport-Security         HTTPS only, once deployed with HTTPS
// - no X-Powered-By: Express          do not advertise the server software
//
// Two sets of rules, chosen by the URL:
// 1. /api/... (JSON + Swagger): helmet's strict defaults.
// 2. /uploads/... (documents, receipt and dashboard photos): the React app
//    runs on ANOTHER origin (:5173) and shows these files in an <img> and,
//    for PDFs, in an <iframe> (admin DocumentViewer). Helmet's defaults
//    would block both, so for uploads:
//    - Cross-Origin-Resource-Policy: cross-origin  (the <img> may load it)
//    - no X-Frame-Options (it can only say DENY or SAMEORIGIN); instead
//      CSP frame-ancestors lists exactly who may frame a file: this server
//      and the frontend origins from CORS_ORIGINS.
export function securityHeaders(frontendOrigins: string[]) {
  const forApi = helmet({
    contentSecurityPolicy: {
      directives: {
        // We serve plain http on localhost. This directive would make the
        // Swagger page rewrite its own requests to https://localhost:4000,
        // which does not exist. HTTPS in production = proxy + HSTS.
        'upgrade-insecure-requests': null,
      },
    },
  });

  const forUploads = helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    xFrameOptions: false,
    // helmet's CSP always includes rules for web pages (default-src ...).
    // A PDF shown by the browser's own viewer must not get those, so the
    // CSP of an upload is written by hand below, with frame-ancestors only.
    contentSecurityPolicy: false,
  });
  const uploadsFrameAncestors = `frame-ancestors 'self' ${frontendOrigins.join(' ')}`;

  // An Express middleware: runs before every request reaches Nest or the
  // static file server, and picks one of the two rule sets
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith(UPLOADS_URL_PREFIX)) {
      return forApi(req, res, next);
    }
    res.setHeader('Content-Security-Policy', uploadsFrameAncestors);
    return forUploads(req, res, next);
  };
}
