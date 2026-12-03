"use client";

import { useEffect } from "react";

/**
 * Défilement fluide (Lenis) et révélations (GSAP ScrollTrigger).
 * Rien ne se lance si l'utilisateur a demandé à réduire les animations ;
 * sans JavaScript, tout le contenu reste visible.
 */
export function Motion() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cleanup = () => {};
    let cancelled = false;

    (async () => {
      const [{ default: Lenis }, { gsap }, { ScrollTrigger }] = await Promise.all([
        import("lenis"),
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);

      // Au tactile, le défilement natif reste le plus fluide : Lenis ne le remplace pas.
      const lenis = new Lenis({ duration: 1.1, easing: (t: number) => 1 - Math.pow(1 - t, 4) });
      lenis.on("scroll", ScrollTrigger.update);
      const raf = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);

      document.documentElement.classList.add("motion-ready");

      const reveal = (targets: string | Element[]) =>
        ScrollTrigger.batch(targets, {
          start: "top 88%",
          once: true,
          onEnter: (els) =>
            gsap.to(els, { opacity: 1, y: 0, duration: 0.7, ease: "expo.out", stagger: 0.06, overwrite: true }),
        });

      const ctx = gsap.context(() => {
        reveal("[data-reveal]");

        gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((el) => {
          const speed = Number(el.dataset.parallax) || 0.2;
          gsap.to(el, {
            yPercent: speed * 100,
            ease: "none",
            scrollTrigger: { trigger: el.closest("section") ?? el, start: "top top", end: "bottom top", scrub: true },
          });
        });

        // L'accueil s'efface doucement pendant que la liste glisse par-dessus.
        const hero = document.querySelector<HTMLElement>("[data-hero]");
        if (hero) {
          gsap.to(hero.querySelector("[data-hero-inner]"), {
            scale: 0.92,
            opacity: 0.25,
            ease: "none",
            scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true },
          });
        }
      });

      // Éléments montés après coup (filtre par catégorie) : ils reçoivent aussi leur révélation,
      // sinon ils resteraient invisibles. Les positions sont recalculées car la hauteur a changé.
      let pending = 0;
      const observer = new MutationObserver((records) => {
        const added: Element[] = [];
        let removed = false;
        const hasReveal = (n: Node) =>
          n instanceof Element && (n.matches("[data-reveal]") || n.querySelector("[data-reveal]") !== null);
        for (const r of records) {
          r.addedNodes.forEach((n) => {
            if (!(n instanceof Element)) return;
            if (n.matches("[data-reveal]")) added.push(n);
            added.push(...n.querySelectorAll("[data-reveal]"));
          });
          if (!removed) r.removedNodes.forEach((n) => (removed ||= hasReveal(n)));
        }
        if (!added.length && !removed) return;
        if (added.length) ctx.add(() => reveal(added));
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(() => ScrollTrigger.refresh());
      });
      observer.observe(document.body, { childList: true, subtree: true });

      // Liens d'ancre internes : défilement fluide.
      const onClick = (e: MouseEvent) => {
        const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
        if (!a) return;
        const target = document.querySelector(a.getAttribute("href")!);
        if (target) {
          e.preventDefault();
          lenis.scrollTo(target as HTMLElement, { offset: -8 });
        }
      };
      document.addEventListener("click", onClick);

      cleanup = () => {
        document.removeEventListener("click", onClick);
        observer.disconnect();
        cancelAnimationFrame(pending);
        ctx.revert();
        gsap.ticker.remove(raf);
        lenis.destroy();
        document.documentElement.classList.remove("motion-ready");
      };
    })();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  return null;
}
