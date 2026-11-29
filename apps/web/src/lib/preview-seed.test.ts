import { describe, expect, it } from "vite-plus/test";

import {
  demoCategories,
  demoHomeImages,
  demoImageSources,
  demoProducts,
  demoVariantSku,
  slugifyDemoProduct,
} from "./demo-catalog";
import {
  isAuthorizedPreviewSeedRequest,
  previewSeedRequestSchema,
} from "./preview-seed";

const validToken = "preview-token-0123456789abcdef";
const maxSlugLength = 160;

describe(isAuthorizedPreviewSeedRequest, () => {
  it("accepts requests only in preview with a matching token", () => {
    expect(
      isAuthorizedPreviewSeedRequest({
        appEnv: "preview",
        expectedToken: validToken,
        providedToken: validToken,
      })
    ).toBeTruthy();
  });

  it("refuses every non-preview environment even with a matching token", () => {
    for (const appEnv of ["production", "e2e", "development", undefined, ""]) {
      expect(
        isAuthorizedPreviewSeedRequest({
          appEnv,
          expectedToken: validToken,
          providedToken: validToken,
        })
      ).toBeFalsy();
    }
  });

  it("refuses missing, short, mismatched, and different-length tokens", () => {
    const base = { appEnv: "preview", expectedToken: validToken };

    const requests = [
      // oxlint-disable-next-line sonarjs/no-undefined-assignment -- the contract accepts a missing header.
      { ...base, providedToken: undefined },
      { ...base, providedToken: null },
      { ...base, providedToken: "" },
      { ...base, providedToken: "preview-token-0123456789abcdeX" },
      { ...base, providedToken: `${validToken}-longer` },
      {
        appEnv: "preview",
        // oxlint-disable-next-line sonarjs/no-undefined-assignment -- the contract accepts a missing token.
        expectedToken: undefined,
        providedToken: validToken,
      },
      { appEnv: "preview", expectedToken: "short", providedToken: "short" },
    ];

    expect(
      requests.map((request) => isAuthorizedPreviewSeedRequest(request))
    ).toStrictEqual(requests.map(() => false));
  });
});

describe("Preview seed request schema", () => {
  it("defaults to the first two-product page", () => {
    expect(previewSeedRequestSchema.parse({})).toStrictEqual({
      limit: 2,
      offset: 0,
    });
  });

  it("accepts the maximum page size with a nonzero offset", () => {
    expect(
      previewSeedRequestSchema.parse({ limit: 2, offset: 10 })
    ).toStrictEqual({
      limit: 2,
      offset: 10,
    });
  });

  it("rejects negative offsets and out-of-range limits", () => {
    expect(
      previewSeedRequestSchema.safeParse({ offset: -1 }).success
    ).toBeFalsy();
    expect(
      previewSeedRequestSchema.safeParse({ limit: 0 }).success
    ).toBeFalsy();
    expect(
      previewSeedRequestSchema.safeParse({ limit: 3 }).success
    ).toBeFalsy();
    expect(
      previewSeedRequestSchema.safeParse({ limit: 1.5 }).success
    ).toBeFalsy();
  });
});

describe("demo catalog", () => {
  it("every image key resolves to a primary and a picsum fallback URL", () => {
    const keys = new Set([
      ...Object.values(demoHomeImages),
      ...demoProducts.flatMap((item) => item.images),
    ]);

    for (const key of keys) {
      const source = demoImageSources[key];
      expect(
        source.primaryUrl.startsWith("https://images.unsplash.com/")
      ).toBeTruthy();
      expect(
        source.fallbackUrl.startsWith(`https://picsum.photos/seed/${key}/`)
      ).toBeTruthy();
    }
  });

  it("every product points at an existing category", () => {
    const slugs = new Set(demoCategories.map(({ slug }) => slug));

    for (const item of demoProducts) {
      expect(slugs.has(item.category)).toBeTruthy();
    }
  });

  it("product slugs and variant SKUs are unique and within limits", () => {
    const slugs = demoProducts.map((item) => slugifyDemoProduct(item.name));
    expect(new Set(slugs).size).toBe(slugs.length);

    const skus = demoProducts.flatMap((item) =>
      item.variants.map((_variant, index) =>
        demoVariantSku(slugifyDemoProduct(item.name), index)
      )
    );

    expect(new Set(skus).size).toBe(skus.length);

    for (const slug of slugs) {
      expect(slug).toMatch(/^demo-[a-z0-9]+(?:-[a-z0-9]+)*$/u);
      expect(slug.length).toBeLessThanOrEqual(maxSlugLength);
    }
  });

  it("builds deterministic demo SKUs", () => {
    expect(demoVariantSku("demo-agenda-diaria-premium", 1)).toBe(
      "DEMO-AGENDA-DIARIA-PREMIUM-2"
    );
  });
});
