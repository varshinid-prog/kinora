import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { DigitalTwinViewer } from "@/components/digital-twin/digital-twin-viewer";

const profile = {
  patientId: "4a634bdc-c364-463d-bc7d-df26624fa13d",
  calibratedAt: "2026-12-28T09:23:59.430Z",
  schemaVersion: "1.0.0" as const,
  proportions: { shoulderWidthRatio: .28, torsoLengthRatio: .48, upperArmLengthRatio: .27, forearmLengthRatio: .25, sampleCount: 20 },
};

describe("patient-specific Three.js viewer integration", () => {
  it("keeps React loading UI outside the imperative canvas host", () => {
    const markup = renderToStaticMarkup(<DigitalTwinViewer profile={profile} manageFullscreen={false} />);
    const host = markup.match(/<div class="[^"]*surface[^"]*"[^>]*><\/div>/);
    expect(host).not.toBeNull();
    expect(markup).toContain("Preparing proportional model…");
    expect(host?.[0]).not.toContain("Preparing proportional model");
    expect(markup).not.toContain("View fullscreen");
  });

  it("exposes only accessible Front and Side viewing controls", () => {
    const markup = renderToStaticMarkup(<DigitalTwinViewer profile={profile} manageFullscreen={false} />);
    expect(markup).toContain('role="group" aria-labelledby="twin-view-label"');
    expect(markup).toContain('aria-pressed="true">Front</button>');
    expect(markup).toContain('aria-pressed="false">Side</button>');
    expect(markup).not.toContain("Quarter turn");
    expect(markup).not.toContain("<select");
  });
});
