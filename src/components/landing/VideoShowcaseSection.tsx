import { motion } from "framer-motion";
import { Play, X } from "lucide-react";
import { useState } from "react";
import interviewImg from "@/assets/interview-scene.jpg";
import { Button } from "@/components/ui/button";
import { useCookieConsent } from "@/components/CookieConsent";

// Third-party career-advice videos (Indeed, HBR and others), embedded from
// YouTube. They are not M-Ploy success stories and are labelled as external
// resources. The YouTube player (and its cookies) loads only after the user
// allows embeds in cookie preferences, or clicks "Allow & play" here.
const videos = [
  { title: "Best Way to Prepare for an Interview", duration: "29:50", videoId: "JBNkIAG1V2E" },
  { title: "How to Prepare for a Job Interview 2025", duration: "23:20", videoId: "dCJlA42sYbo" },
  { title: "Stand Out in a Job Interview — HBR", duration: "12:04", videoId: "ZU9x1vFx5lI" },
];

const FEATURED = { title: "Tips to Ace Your Job Interviews — Indeed's Ultimate Guide", duration: "7:38", videoId: "3TnsIbJNm5E" };

const VideoShowcaseSection = () => {
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [pendingVideoId, setPendingVideoId] = useState<string | null>(null);
  const { embeds, grant } = useCookieConsent();

  const requestPlay = (videoId: string) => {
    if (embeds) {
      setActiveVideoId(activeVideoId === videoId ? null : videoId);
    } else {
      setPendingVideoId(videoId);
    }
  };

  const allowAndPlay = () => {
    grant("preferences");
    if (pendingVideoId) setActiveVideoId(pendingVideoId);
    setPendingVideoId(null);
  };

  const player = (video: { title: string; videoId: string }) => (
    <div className="aspect-video relative">
      <iframe
        width="100%"
        height="100%"
        src={`https://www.youtube-nocookie.com/embed/${video.videoId}?autoplay=1&rel=0`}
        title={video.title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="w-full h-full border-0"
      />
      <button
        onClick={() => setActiveVideoId(null)}
        aria-label={`Close video: ${video.title}`}
        className="absolute top-3 right-3 h-9 w-9 rounded-full bg-background/80 flex items-center justify-center hover:bg-background transition-colors z-10"
      >
        <X className="h-4 w-4 text-foreground" aria-hidden="true" />
      </button>
    </div>
  );

  const consentPrompt = (videoId: string) =>
    pendingVideoId === videoId && !embeds ? (
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-foreground/70 p-4 text-center">
        <p className="text-sm text-primary-foreground max-w-sm">
          This video is hosted by YouTube, which sets cookies. Allow embeds to play it here,
          or watch it on YouTube instead.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button size="sm" onClick={allowAndPlay} className="rounded-xl">Allow &amp; play</Button>
          <Button size="sm" variant="outline" asChild className="rounded-xl">
            <a href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noopener noreferrer">
              Watch on YouTube
            </a>
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setPendingVideoId(null)} className="rounded-xl text-primary-foreground">
            Not now
          </Button>
        </div>
      </div>
    ) : null;

  return (
    <section className="py-28 bg-background relative overflow-hidden">
      <div className="absolute top-0 right-0 w-[400px] h-[400px] rounded-full bg-secondary/5 blur-[120px]" />
      <div className="absolute bottom-0 left-0 w-[300px] h-[300px] rounded-full bg-primary/5 blur-[100px]" />

      <div className="container mx-auto px-4 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center max-w-2xl mx-auto mb-14"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 mb-5">
            <Play className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">Career Advice Videos</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-5 tracking-tight">
            Interview Tips from <span className="text-gradient-accent">Trusted Sources</span>
          </h2>
          <p className="text-muted-foreground text-lg">
            External career-advice videos from publishers such as Indeed and Harvard Business
            Review, shared as learning resources — not M-Ploy testimonials.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="max-w-4xl mx-auto"
        >
          <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-border group">
            {activeVideoId === FEATURED.videoId && embeds ? (
              player(FEATURED)
            ) : (
              <div className="aspect-video relative">
                <button
                  type="button"
                  onClick={() => requestPlay(FEATURED.videoId)}
                  aria-label={`Play video: ${FEATURED.title}`}
                  className="absolute inset-0 h-full w-full cursor-pointer text-left"
                >
                  <img
                    src={interviewImg}
                    alt=""
                    className="w-full h-full object-cover"
                    loading="lazy" decoding="async"
                  />
                  <span className="absolute inset-0 bg-foreground/30 group-hover:bg-foreground/40 transition-colors duration-300" />
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="h-20 w-20 rounded-full bg-primary/90 flex items-center justify-center shadow-2xl group-hover:scale-110 transition-transform duration-300">
                      <Play className="h-8 w-8 text-primary-foreground ml-1" aria-hidden="true" />
                    </span>
                  </span>
                  <span className="absolute bottom-6 left-6 right-6 block">
                    <span className="block text-primary-foreground font-display font-semibold text-lg drop-shadow-lg">
                      {FEATURED.title}
                    </span>
                    <span className="block text-primary-foreground/80 text-sm drop-shadow-lg">{FEATURED.duration} · via YouTube</span>
                  </span>
                </button>
                {consentPrompt(FEATURED.videoId)}
              </div>
            )}
          </div>
        </motion.div>

        <div className="grid sm:grid-cols-3 gap-5 max-w-4xl mx-auto mt-8">
          {videos.map((vid, i) => (
            <motion.article
              key={vid.videoId}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="relative rounded-2xl overflow-hidden border border-border shadow-card group hover:shadow-lg transition-all hover:-translate-y-1"
            >
              {activeVideoId === vid.videoId && embeds ? (
                player(vid)
              ) : (
                <div className="aspect-video relative">
                  <button
                    type="button"
                    onClick={() => requestPlay(vid.videoId)}
                    aria-label={`Play video: ${vid.title}`}
                    className="absolute inset-0 h-full w-full cursor-pointer"
                  >
                    {/* Thumbnail is served by YouTube; shown as a static image only. */}
                    <img
                      src={`https://img.youtube.com/vi/${vid.videoId}/hqdefault.jpg`}
                      alt=""
                      className="w-full h-full object-cover"
                      loading="lazy" decoding="async"
                    />
                    <span className="absolute inset-0 bg-foreground/20 group-hover:bg-foreground/30 transition-colors flex items-center justify-center">
                      <span className="h-12 w-12 rounded-full bg-card/80 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Play className="h-5 w-5 text-foreground ml-0.5" aria-hidden="true" />
                      </span>
                    </span>
                  </button>
                  {consentPrompt(vid.videoId)}
                </div>
              )}
              <div className="p-4 bg-card">
                <p className="font-display font-semibold text-card-foreground text-sm">{vid.title}</p>
                <p className="text-xs text-muted-foreground">{vid.duration} · via YouTube</p>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default VideoShowcaseSection;
