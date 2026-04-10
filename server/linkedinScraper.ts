/**
 * LinkedIn profile scraper.
 * Uses puppeteer-core with the system Chromium browser.
 * Only call this from authenticated (logged-in) server-side procedures.
 */
import puppeteer from "puppeteer-core";
import crypto from "crypto";

export interface WorkExperience {
  company: string;
  title: string;
  startDate: string;
  endDate: string;
  description: string;
  entryHash: string;
}

export interface ScrapedProfile {
  slug: string;
  fullUrl: string;
  fullName: string;
  headline: string;
  profilePhotoUrl: string;
  workExperience: WorkExperience[];
}

/**
 * Extract the LinkedIn slug from a full URL.
 * e.g. https://www.linkedin.com/in/john-smith-123abc/ → john-smith-123abc
 */
export function extractLinkedInSlug(url: string): string | null {
  const match = url.match(/linkedin\.com\/in\/([^/?#]+)/i);
  return match ? match[1].replace(/\/$/, "") : null;
}

/**
 * Normalise a LinkedIn URL to the canonical form.
 */
export function normaliseLinkedInUrl(url: string): string {
  const slug = extractLinkedInSlug(url);
  if (!slug) throw new Error("Invalid LinkedIn profile URL");
  return `https://www.linkedin.com/in/${slug}/`;
}

/**
 * Generate a stable hash for a job entry so we can match across re-scrapes.
 */
function hashEntry(company: string, title: string, startDate: string): string {
  return crypto
    .createHash("sha256")
    .update(`${company}|${title}|${startDate}`)
    .digest("hex")
    .substring(0, 16);
}

/**
 * Scrape a LinkedIn profile's public work experience.
 * LinkedIn requires login for most profiles, so we scrape the public view
 * which shows limited but still useful work history.
 */
export async function scrapeLinkedInProfile(
  profileUrl: string
): Promise<ScrapedProfile> {
  const slug = extractLinkedInSlug(profileUrl);
  if (!slug) throw new Error("Invalid LinkedIn profile URL");

  const canonicalUrl = `https://www.linkedin.com/in/${slug}/`;

  const browser = await puppeteer.launch({
    executablePath: "/usr/bin/chromium-browser",
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--no-first-run",
      "--no-zygote",
      "--single-process",
    ],
  });

  try {
    const page = await browser.newPage();

    // Set a realistic user agent
    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    );

    // Block images and fonts to speed up loading
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      const type = req.resourceType();
      if (["image", "font", "media"].includes(type)) {
        req.abort();
      } else {
        req.continue();
      }
    });

    await page.goto(canonicalUrl, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });

    // Wait a moment for dynamic content
    await new Promise((r) => setTimeout(r, 2000));

    const data = await page.evaluate(() => {
      // Try to extract structured data from JSON-LD
      const jsonLdScripts = Array.from(
        document.querySelectorAll('script[type="application/ld+json"]')
      );
      let structuredData: Record<string, unknown> | null = null;
      for (const script of jsonLdScripts) {
        try {
          const parsed = JSON.parse(script.textContent || "");
          if (parsed["@type"] === "Person") {
            structuredData = parsed;
            break;
          }
        } catch {
          // ignore
        }
      }

      // Extract name
      const nameEl =
        document.querySelector("h1.top-card-layout__title") ||
        document.querySelector("h1.text-heading-xlarge") ||
        document.querySelector("h1");
      const fullName = nameEl?.textContent?.trim() || "";

      // Extract headline
      const headlineEl =
        document.querySelector(".top-card-layout__headline") ||
        document.querySelector(".text-body-medium.break-words") ||
        document.querySelector('[data-generated-suggestion-target="urn:li:fs_normalized_profile"]');
      const headline = headlineEl?.textContent?.trim() || "";

      // Extract profile photo
      const photoEl = document.querySelector(
        ".top-card__profile-image, .profile-photo-edit__preview, img.pv-top-card-profile-picture__image"
      ) as HTMLImageElement | null;
      const profilePhotoUrl = photoEl?.src || "";

      // Extract work experience from the public profile
      const expItems: {
        company: string;
        title: string;
        startDate: string;
        endDate: string;
        description: string;
      }[] = [];

      // Try multiple selectors for experience section
      const expSection =
        document.querySelector("#experience") ||
        document.querySelector('[id*="experience"]') ||
        document.querySelector(".experience-section");

      if (expSection) {
        const items = expSection.querySelectorAll(
          "li.artdeco-list__item, li.experience-item, .pvs-list__item--line-separated"
        );
        items.forEach((item) => {
          const titleEl = item.querySelector(
            ".t-bold span, .experience-item__title, [aria-label]"
          );
          const companyEl = item.querySelector(
            ".t-14.t-normal span, .experience-item__subtitle, .t-normal"
          );
          const dateEl = item.querySelector(
            ".t-14.t-normal.t-black--light span, .experience-item__duration, .pvs-entity__caption-wrapper"
          );
          const descEl = item.querySelector(
            ".pv-entity__description, .experience-item__description, .inline-show-more-text"
          );

          const title = titleEl?.textContent?.trim() || "";
          const company = companyEl?.textContent?.trim() || "";
          const dateText = dateEl?.textContent?.trim() || "";
          const description = descEl?.textContent?.trim() || "";

          // Parse dates from "Jan 2020 – Present" or "2020 – 2022"
          const dateParts = dateText.split("–").map((s) => s.trim());
          const startDate = dateParts[0] || "";
          const endDate = dateParts[1] || "Present";

          if (title || company) {
            expItems.push({ company, title, startDate, endDate, description });
          }
        });
      }

      // Fallback: try structured data
      if (expItems.length === 0 && structuredData) {
        const worksFor = (structuredData as Record<string, unknown>)["worksFor"];
        if (Array.isArray(worksFor)) {
          worksFor.forEach((org: Record<string, unknown>) => {
            expItems.push({
              company: String(org["name"] || ""),
              title: String(org["jobTitle"] || ""),
              startDate: "",
              endDate: "",
              description: "",
            });
          });
        }
      }

      return { fullName, headline, profilePhotoUrl, expItems };
    });

    const workExperience: WorkExperience[] = data.expItems.map((item) => ({
      ...item,
      entryHash: hashEntry(item.company, item.title, item.startDate),
    }));

    return {
      slug,
      fullUrl: canonicalUrl,
      fullName: data.fullName,
      headline: data.headline,
      profilePhotoUrl: data.profilePhotoUrl,
      workExperience,
    };
  } finally {
    await browser.close();
  }
}
