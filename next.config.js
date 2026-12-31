export default {
  devIndicators: false,
  async redirects() {
    return process.env.VERCEL_ENV === "production"
      ? [{
          source: "/:path*",
          has: [{ type: "host", value: "called-it-dev\\.vercel\\.app" }],
          destination: "https://called-it-2027.vercel.app/:path*",
          permanent: false,
        }]
      : [];
  },
};
