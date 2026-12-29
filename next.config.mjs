// Security headers for every response.
// No script-src CSP yet: Google sign-in loads scripts and frames from Google domains,
// so a full CSP needs testing on the live site first. The directives below are safe as is.
const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The Google sign-in popup needs to talk back to this window.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // The salary slip route reads the company template PDF at runtime.
  outputFileTracingIncludes: {
    "/api/payroll/slip/[month]/[uid]": ["./src/assets/salary-slip-template.pdf"],
    "/api/admin/offers/[id]/pdf": ["./src/assets/salary-slip-template.pdf"],
    "/api/onboarding/rules": ["./src/assets/employee-rules-2027.pdf"],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
