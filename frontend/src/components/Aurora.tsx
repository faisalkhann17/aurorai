// Animated background blobs for the auth/marketing pages.
const Aurora = () => (
  <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
    <div className="absolute -top-40 -left-32 h-[36rem] w-[36rem] rounded-full bg-primary/30 blur-3xl animate-blob" />
    <div className="absolute top-1/3 -right-40 h-[34rem] w-[34rem] rounded-full bg-accent/25 blur-3xl animate-blob [animation-delay:-4s]" />
    <div className="absolute bottom-[-10rem] left-1/3 h-[30rem] w-[30rem] rounded-full bg-primary-glow/25 blur-3xl animate-blob [animation-delay:-8s]" />
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,transparent_60%,hsl(var(--background))_100%)]" />
  </div>
);

export default Aurora;
