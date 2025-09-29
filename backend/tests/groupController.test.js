// tests/groupController.test.js
//
// Purpose:
// - Unit test the following functions of groupController:
//   1) createGroup
//   2) getAllGroups
//   3) getUsersWithGroups
//
// Notes on mocking Mongoose:
// - Mongoose query methods are chainable (e.g., find().select().lean()).
// - In tests, we return a "chain" object where each method is a jest.fn()
//   that returns `this` (mockReturnThis()) so the chain can continue.
// - For constructor + save(), we mock the model constructor and the instance.save() method.
//

const {
  createGroup,
  getAllGroups,
  getUsersWithGroups,
} = require("../controllers/groupController");

const Group = require("../models/groupModel");
const User = require("../models/userModel");

jest.mock("../models/groupModel");
jest.mock("../models/userModel");

// Minimal req/res test doubles
const mockReq = (body = {}, query = {}, params = {}) => ({
  body,
  query,
  params,
});

const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnThis();
  res.json = jest.fn().mockReturnThis();
  return res;
};

describe("groupController - first 3 functions", () => {
  let req;
  let res;

  // Silence console noise during expected error-path tests
  let errorSpy;
  let warnSpy;
  beforeAll(() => {
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterAll(() => {
    errorSpy?.mockRestore();
    warnSpy?.mockRestore();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    res = mockRes();
  });

  // ==========================================================================================
  // createGroup
  // ==========================================================================================
  describe("createGroup", () => {
    const NOW = new Date("2024-01-01T00:00:00.000Z");
    const name = "Alpha";
    const savedDoc = { _id: "g1", name, createdAt: NOW };

    // Helper: mock the duplicate check chain
    // Simulates: Group.findOne({ name }).collation({ locale:'en', strength:2 }).lean()
    const makeDupCheckChain = (dupDoc) => {
      const chain = {
        collation: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(dupDoc || null),
      };
      Group.findOne.mockReturnValue(chain);
      return chain;
    };

    /**
     * Test: Responds 400 when name is missing/blank (trim).
     * Scenario: req.body.name = "   "
     * Expected: 400 + { message: "Group name is required" }
     * Side effect: Should not hit DB (no Group.findOne call).
     */
    it("400 when name is missing/blank (trim)", async () => {
      req = mockReq({ name: "   " });
      await createGroup(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Group name is required" });
      expect(Group.findOne).not.toHaveBeenCalled();
    });

    /**
     * Test: Responds 409 when duplicate exists (case-insensitive).
     * Scenario: Duplicate is found by findOne().collation().lean()
     * Expected: 409 + { message: "Group name already exists" }
     */
    it("409 when duplicate exists (case-insensitive via collation)", async () => {
      const chain = makeDupCheckChain({ _id: "dup" });

      req = mockReq({ name });
      await createGroup(req, res);

      expect(Group.findOne).toHaveBeenCalledWith({ name: "Alpha" });
      expect(chain.collation).toHaveBeenCalledWith({ locale: "en", strength: 2 });
      expect(chain.lean).toHaveBeenCalledTimes(1);

      expect(res.status).toHaveBeenCalledWith(409);
      expect(res.json).toHaveBeenCalledWith({ message: "Group name already exists" });
    });

    /**
     * Test: Responds 201 on success with minimal fields.
     * Scenario: No duplicate; save succeeds.
     * Expected: 201 + { _id, name, createdAt }
     */
    it("201 on success, returns _id, name, createdAt", async () => {
      makeDupCheckChain(null); // no duplicate

      // Mock "new Group(...).save()"
      Group.mockImplementation((doc) => ({
        ...doc,
        save: jest.fn().mockResolvedValue(savedDoc),
      }));

      req = mockReq({ name });
      await createGroup(req, res);

      // Constructor called with trimmed name
      expect(Group).toHaveBeenCalledWith({ name: "Alpha" });

      // Save called once
      const inst = Group.mock.results[0].value;
      expect(inst.save).toHaveBeenCalledTimes(1);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        _id: "g1",
        name: "Alpha",
        createdAt: NOW,
      });
    });

    /**
     * Test: Responds 500 when save throws.
     * Scenario: No duplicate; save rejects.
     * Expected: 500 + { message: "Failed to create group" }
     */
    it("500 when save throws", async () => {
      makeDupCheckChain(null); // no duplicate

      Group.mockImplementation((doc) => ({
        ...doc,
        save: jest.fn().mockRejectedValue(new Error("db error")),
      }));

      req = mockReq({ name });
      await createGroup(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ message: "Failed to create group" });
    });

    /**
     * Test: Responds 500 when duplicate-check chain throws.
     * Scenario: findOne().collation().lean() rejects
     * Expected: 500 + { message: "Failed to create group" }
     */
    it("500 when duplicate check throws", async () => {
      const chain = {
        collation: jest.fn().mockReturnThis(),
        lean: jest.fn().mockRejectedValue(new Error("dup check broken")),
      };
      Group.findOne.mockReturnValue(chain);

      req = mockReq({ name });
      await createGroup(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ message: "Failed to create group" });
    });
  });

  // ==========================================================================================
  // getAllGroups
  // ==========================================================================================
  describe("getAllGroups", () => {
    const mockGroups = [
      { _id: "g1", name: "Alpha" },
      { _id: "g2", name: "Beta" },
    ];

    // Helper: mock the chain for Group.find().select().lean()
    const makeFindChain = (resolved, rejectErr) => {
      const chain = {
        select: jest.fn().mockReturnThis(),
        lean: rejectErr
          ? jest.fn().mockRejectedValue(rejectErr)
          : jest.fn().mockResolvedValue(resolved),
      };
      Group.find.mockReturnValue(chain);
      return chain;
    };

    /**
     * Test: Responds 200 with list of groups.
     * Scenario: Query succeeds and returns array.
     * Expected: res.json(groups), no res.status call (defaults to 200).
     */
    it("200 returns groups", async () => {
      const chain = makeFindChain(mockGroups);

      req = mockReq();
      await getAllGroups(req, res);

      expect(Group.find).toHaveBeenCalledTimes(1);
      expect(chain.select).toHaveBeenCalledWith("name _id");
      expect(chain.lean).toHaveBeenCalledTimes(1);

      expect(res.json).toHaveBeenCalledWith(mockGroups);
      expect(res.status).not.toHaveBeenCalled();
    });

    /**
     * Test: Responds 500 when query fails.
     * Scenario: find().select().lean() rejects
     * Expected: 500 + { message: "Failed to fetch groups" }
     */
    it("500 when query fails", async () => {
      makeFindChain(null, new Error("DB read error"));

      req = mockReq();
      await getAllGroups(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ message: "Failed to fetch groups" });
    });
  });

  // ==========================================================================================
  // getUsersWithGroups
  // ==========================================================================================
  describe("getUsersWithGroups", () => {
    // What the DB returns (with nested group docs)
    const mockUsersRaw = [
      {
        _id: "u1",
        firstName: "Alice",
        lastName: "Zephyr",
        email: "alice@example.com",
        groups: [{ _id: "g1", name: "Alpha" }, { _id: "g2", name: "Beta" }],
      },
      {
        _id: "u2",
        firstName: "Bob",
        lastName: "Yellow",
        email: "bob@example.com",
        groups: [{ _id: "g1", name: "Alpha" }],
      },
    ];

    // What the controller maps to (only group names)
    const expectedMapped = [
      { _id: "u1", firstName: "Alice", lastName: "Zephyr", groups: ["Alpha", "Beta"] },
      { _id: "u2", firstName: "Bob", lastName: "Yellow", groups: ["Alpha"] },
    ];

    // Helper: mock chain for User.find().select().populate().sort().lean()
    const makeUserFindChain = (resolved, rejectErr) => {
      const chain = {
        select: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        lean: rejectErr
          ? jest.fn().mockRejectedValue(rejectErr)
          : jest.fn().mockResolvedValue(resolved),
      };
      User.find.mockReturnValue(chain);
      return chain;
    };

    /**
     * Test: No filters ⇒ returns enabled users mapped to group names.
     * Scenario: req.query empty; controller adds { enabled: true }
     * Expected: res.json(mapped users)
     */
    it("no filters ⇒ returns enabled users mapped to names", async () => {
      const chain = makeUserFindChain(mockUsersRaw);

      req = mockReq({}, {}); // no query filters
      await getUsersWithGroups(req, res);

      expect(User.find).toHaveBeenCalledTimes(1);
      const queryArg = User.find.mock.calls[0][0];
      expect(queryArg).toMatchObject({ enabled: true });
      expect(queryArg.groups).toBeUndefined();

      expect(chain.select).toHaveBeenCalledWith("firstName lastName email groups");
      expect(chain.populate).toHaveBeenCalledWith("groups", "name _id");
      expect(chain.sort).toHaveBeenCalledWith({ lastName: 1, firstName: 1 });

      expect(res.json).toHaveBeenCalledWith(expectedMapped);
    });

    /**
     * Test: Filter by groupId ⇒ controller queries by groups: <id>.
     * Scenario: req.query.groupId exists
     * Expected: res.json(mapped users), User.find called with { enabled: true, groups: groupId }
     */
    it("filter by groupId ⇒ adds groups: <id> to query", async () => {
      const chain = makeUserFindChain(mockUsersRaw);

      req = mockReq({}, { groupId: "g1" });
      await getUsersWithGroups(req, res);

      const queryArg = User.find.mock.calls[0][0];
      expect(queryArg).toMatchObject({ enabled: true, groups: "g1" });

      expect(chain.select).toHaveBeenCalledWith("firstName lastName email groups");
      expect(chain.populate).toHaveBeenCalledWith("groups", "name _id");

      expect(res.json).toHaveBeenCalledWith(expectedMapped);
    });

    /**
     * Test: Filter by groupName ⇒ resolves the group _id first, then queries users by that _id.
     * Scenario: req.query.groupName exists and Group.findOne returns {_id}
     * Expected: res.json(mapped users), Group.findOne called with { name }, then User.find with groups: <resolved _id>
     */
    it("filter by groupName ⇒ resolves to groupId and queries users", async () => {
      // Mock Group.findOne({ name }).select("_id")
      const findOneChain = {
        select: jest.fn().mockResolvedValue({ _id: "g2" }),
      };
      Group.findOne.mockReturnValue(findOneChain);

      const chain = makeUserFindChain(mockUsersRaw);

      req = mockReq({}, { groupName: "Beta" });
      await getUsersWithGroups(req, res);

      expect(Group.findOne).toHaveBeenCalledWith({ name: "Beta" });
      expect(findOneChain.select).toHaveBeenCalledWith("_id");

      const queryArg = User.find.mock.calls[0][0];
      expect(queryArg).toMatchObject({ enabled: true, groups: "g2" });

      expect(chain.populate).toHaveBeenCalledWith("groups", "name _id");
      expect(res.json).toHaveBeenCalledWith(expectedMapped);
    });

    /**
     * Test: Filter by groupName but group not found ⇒ early return [] (no User.find).
     * Scenario: Group.findOne returns null
     * Expected: res.json([]) and User.find not called
     */
    it("filter by groupName but group not found ⇒ returns []", async () => {
      const findOneChain = {
        select: jest.fn().mockResolvedValue(null),
      };
      Group.findOne.mockReturnValue(findOneChain);

      req = mockReq({}, { groupName: "NoSuch" });
      await getUsersWithGroups(req, res);

      expect(Group.findOne).toHaveBeenCalledWith({ name: "NoSuch" });
      expect(findOneChain.select).toHaveBeenCalledWith("_id");
      expect(User.find).not.toHaveBeenCalled();

      expect(res.json).toHaveBeenCalledWith([]);
    });

    /**
     * Test: Responds 500 when users query chain fails.
     * Scenario: User.find().select().populate().sort().lean() rejects
     * Expected: 500 + { message: "Failed to fetch users with groups" }
     */
    it("500 when User.find chain fails", async () => {
      makeUserFindChain(null, new Error("user read error"));

      req = mockReq({}, {}); // no filter
      await getUsersWithGroups(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ message: "Failed to fetch users with groups" });
    });

    /**
     * Test: Responds 500 when Group.findOne (by name) fails.
     * Scenario: Group.findOne({ name }).select("_id") rejects
     * Expected: 500 + { message: "Failed to fetch users with groups" }
     */
    it("500 when Group.findOne (by name) fails", async () => {
      const findOneChain = {
        select: jest.fn().mockRejectedValue(new Error("group read error")),
      };
      Group.findOne.mockReturnValue(findOneChain);

      req = mockReq({}, { groupName: "Alpha" });
      await getUsersWithGroups(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ message: "Failed to fetch users with groups" });
    });
  });
});
