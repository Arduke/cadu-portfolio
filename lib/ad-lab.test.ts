import { describe, expect, it } from "vitest";
import { BIDDERS, BID_TIMEOUT, readLoad, runAuction, stepOf } from "./ad-lab";

const HOST = "https://pagead2.googlesyndication.com";
const req = (name: string, startTime: number, responseEnd: number, transferSize = 0) => ({ name, startTime, responseEnd, transferSize });

describe("stepOf", () => {
  it("recognises the requests of an ad load", () => {
    expect(stepOf(`${HOST}/tag/js/gpt.js`)).toBe("tag");
    expect(stepOf(`${HOST}/pagead/managed/js/gpt/m202612090101/pubads_impl.js?cb=1`)).toBe("engine");
    expect(stepOf(`${HOST}/pagead/ppub_config?ippd=localhost`)).toBe("config");
    expect(stepOf(`${HOST}/gampad/ads?pvsid=1`)).toBe("request");
    expect(stepOf("https://abc.safeframe.googlesyndication.com/safeframe/1-0-46/html/container.html")).toBe("frame");
    expect(stepOf("https://ep2.adtrafficquality.google/sodar/sodar2.js")).toBe("quality");
    expect(stepOf("https://example.com/x.js")).toBeNull();
  });
});

describe("readLoad", () => {
  const load = readLoad(
    [
      req(`${HOST}/tag/js/gpt.js`, 100, 250, 40_000),
      req(`${HOST}/pubads_impl.js`, 260, 300, 240_000),
      req(`${HOST}/gampad/ads?x`, 310, 400, 500),
      req("https://ep1.adtrafficquality.google/sodar?late", 5000, 5100, 300),
    ],
    100,
    700,
  );

  it("measures from the start of the run, in load order", () => {
    expect(load.total).toBe(600);
    expect(load.rows.map((r) => r.step)).toEqual(["tag", "engine", "request", "draw"]);
    expect(load.rows[0].spans).toEqual([{ start: 0, end: 150 }]);
  });

  it("names the slowest step", () => {
    expect([load.slowest, load.slowestMs]).toEqual(["draw", 300]);
  });

  it("leaves out what started after the ad was up", () => {
    expect(load.bytes).toBe(280_500);
  });
});

describe("runAuction", () => {
  /** Feeds fixed numbers: for each bidder, speed, then pass (0) or bid (1), then price. */
  const feed = (rows: number[][]) => {
    const flat = rows.flat();
    return () => flat.shift()!;
  };

  it("gives it to the highest bid that arrives in time, and reports a better one that was late", () => {
    const a = runAuction(feed([[0.1, 1, 0.2], [0.2, 1, 0.6], [0.99, 1, 0.9], [0.3, 0], [0.4, 1, 0.1]]));
    expect(a.winner?.bidder).toBe(BIDDERS[1]);
    expect(a.missed?.bidder).toBe(BIDDERS[2]);
    expect(a.bids[3].cpm).toBeNull();
  });

  it("never lets a late or empty bid win", () => {
    for (let i = 0; i < 500; i++) {
      const { winner, bids } = runAuction();
      if (winner) expect(winner.ms).toBeLessThanOrEqual(BID_TIMEOUT);
      else expect(bids.every((b) => b.late || b.cpm === null)).toBe(true);
    }
  });
});
