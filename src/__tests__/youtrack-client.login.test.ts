import nock from "nock";
import { afterEach, describe, expect, it } from "vitest";

import { mapIssue, mapIssueBrief, mapIssueDetails } from "../utils/mappers.js";
import { YoutrackClient } from "../youtrack-client.js";
import { DEFAULT_PAGE_SIZE } from "../youtrack-client/base.js";

const baseUrl = "https://yt.test";
const config = { baseUrl, token: "perm:test", defaultProject: "BC", outputDir: "/tmp", timezone: "UTC" };
const target = { login: "sam", id: "1-2" };
const similar = { login: "samuel", id: "1-3" };

describe("exact user lookup", () => {
  afterEach(() => { nock.cleanAll(); });

  it("finds the exact login on a cold lookup and caches it", async () => {
    const client = new YoutrackClient(config);
    const scope = nock(baseUrl).get("/api/users")
      .query({ query: "sam", $top: DEFAULT_PAGE_SIZE, $skip: 0, fields: /login/ })
      .reply(200, [similar, target]);

    expect(await client.resolveAssignee("sam")).toEqual(target);
    expect(await client.getUserByLogin("sam")).toEqual(target);
    scope.done();
  });

  it("assigns the exact user when creating an issue without a warm cache", async () => {
    const client = new YoutrackClient(config);
    const issue = { id: "2-1", idReadable: "BC-1", summary: "Example", project: { id: "2-0", shortName: "BC" } };
    const scope = nock(baseUrl)
      .post("/api/issues").query(true).reply(200, issue)
      .get("/api/users").query(true).reply(200, [similar, target])
      .post("/api/issues/BC-1", (body: { customFields: unknown[] }) => {
        expect(body.customFields).toEqual([expect.objectContaining({ name: "Assignee", value: target })]);

        return true;
      }).reply(200, {})
      .get("/api/issues/BC-1").query(true).reply(200, { ...issue, customFields: [{ name: "Assignee", value: target }] });
    const result = await client.createIssue({ projectId: "2-0", summary: issue.summary, assigneeLogin: target.login });

    expect(result).not.toHaveProperty("partialErrors");
    expect(result.issue.assignee).toMatchObject(target);
    scope.done();
  });

  it("keeps assignment consistent across issue responses", () => {
    const field = { id: "3-1", name: "Assignee", $type: "SingleUserIssueCustomField", value: target };
    const issue = { id: "2-1", idReadable: "BC-1", customFields: [field] };

    for (const map of [mapIssue, mapIssueBrief, mapIssueDetails]) {
      expect(map(issue).assignee).toMatchObject(target);
      expect(map({ ...issue, assignee: similar }).assignee).toEqual(similar);
      expect(map({ ...issue, customFields: [] }).assignee).toBeNull();
    }
  });

  it("never assigns the first partial match", async () => {
    const client = new YoutrackClient(config);
    const scope = nock(baseUrl).get("/api/users").query(true).reply(200, [similar]);

    await expect(client.assignIssue({ issueId: "BC-1", assigneeLogin: "sam" })).rejects.toThrow("not found");
    scope.done();
  });

  it("continues after a full page of partial matches", async () => {
    const client = new YoutrackClient(config);
    const scope = nock(baseUrl).get("/api/users").query(true)
      .reply(200, Array.from({ length: DEFAULT_PAGE_SIZE }, (_, i) => ({ login: `sam${String(i)}` })))
      .get("/api/users").query(q => q.$skip === String(DEFAULT_PAGE_SIZE)).reply(200, [target]);

    expect(await client.getUserByLogin("sam")).toEqual(target);
    scope.done();
  });

  it("stops if the server ignores pagination", async () => {
    const client = new YoutrackClient(config);

    nock(baseUrl).get("/api/users").query(true).twice().reply(200, Array(DEFAULT_PAGE_SIZE).fill(similar));
    await expect(client.getUserByLogin("sam")).rejects.toThrow("repeated page");
  });

  it("returns null for an empty result", async () => {
    const client = new YoutrackClient(config);

    nock(baseUrl).get("/api/users").query(true).reply(200, []);
    expect(await client.getUserByLogin("sam")).toBeNull();
  });

  it("resolves me directly and reuses the authenticated user", async () => {
    const client = new YoutrackClient(config);

    nock(baseUrl).get("/api/users/me").query(true).reply(200, target);
    expect(await client.resolveAssignee("me")).toEqual(target);
    expect(await client.resolveAssignee("sam")).toEqual(target);
  });

  it("keeps request failures distinct from missing users", async () => {
    const client = new YoutrackClient(config);

    nock(baseUrl).get("/api/users").query(true).reply(503, { error: "unavailable" });
    await expect(client.getUserByLogin("sam")).rejects.toThrow();
  });
});
