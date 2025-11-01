

const {
  createGroup,
  getAllGroups,
  getUsersWithGroups,
  updateGroup,
  addUserToGroup,
  removeUserFromGroup,
  deleteGroupAndCleanup,
  getUnassignedUsers,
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
// Minimal res mock with status and json methods
const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnThis();
  res.json = jest.fn().mockReturnThis();
  return res;
};
// Tests for groupController.js
describe("groupController - functions", () => {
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
// Reset mocks before each test
  beforeEach(() => {
    jest.clearAllMocks();
    res = mockRes();
  });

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

   // it: Responds 400 when name is missing/blank (after trim)
    it("400 when name is missing/blank (trim)", async () => {
      req = mockReq({ name: "   " });
      await createGroup(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "Group name is required",
      });
      expect(Group.findOne).not.toHaveBeenCalled();
    });

    // it: Responds 409 when duplicate group name exists (case-insensitive via collation)
    it("409 when duplicate exists (case-insensitive via collation)", async () => {
      const chain = makeDupCheckChain({ _id: "dup" });

      req = mockReq({ name });
      await createGroup(req, res);

      expect(Group.findOne).toHaveBeenCalledWith({ name: "Alpha" });
      expect(chain.collation).toHaveBeenCalledWith({
        locale: "en",
        strength: 2,
      });
      expect(chain.lean).toHaveBeenCalledTimes(1);

      expect(res.status).toHaveBeenCalledWith(409);
      expect(res.json).toHaveBeenCalledWith({
        message: "Group name already exists",
      });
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

   // Test: Responds 500 when save throws.
    it("500 when save throws", async () => {
      makeDupCheckChain(null); // no duplicate

      Group.mockImplementation((doc) => ({
        ...doc,
        save: jest.fn().mockRejectedValue(new Error("db error")),
      }));

      req = mockReq({ name });
      await createGroup(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Failed to create group",
      });
    });

    // Test: Responds 500 when duplicate check throws.
    it("500 when duplicate check throws", async () => {
      const chain = {
        collation: jest.fn().mockReturnThis(),
        lean: jest.fn().mockRejectedValue(new Error("dup check broken")),
      };
      Group.findOne.mockReturnValue(chain);

      req = mockReq({ name });
      await createGroup(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Failed to create group",
      });
    });
  });

 // getAllGroups
  describe("getAllGroups", () => {
    const mockGroups = [
      { _id: "g1", name: "Alpha" },
      { _id: "g2", name: "Beta" },
    ];

    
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

    
    it("500 when query fails", async () => {
      makeFindChain(null, new Error("DB read error"));

      req = mockReq();
      await getAllGroups(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Failed to fetch groups",
      });
    });
  });

  
  describe("getUsersWithGroups", () => {
   
    const mockUsersRaw = [
      {
        _id: "u1",
        firstName: "Alice",
        lastName: "Zephyr",
        email: "alice@example.com",
        groups: [
          { _id: "g1", name: "Alpha" },
          { _id: "g2", name: "Beta" },
        ],
      },
      {
        _id: "u2",
        firstName: "Bob",
        lastName: "Yellow",
        email: "bob@example.com",
        groups: [{ _id: "g1", name: "Alpha" }],
      },
    ];

    
    const expectedMapped = [
      {
        _id: "u1",
        firstName: "Alice",
        lastName: "Zephyr",
        groups: ["Alpha", "Beta"],
      },
      { _id: "u2", firstName: "Bob", lastName: "Yellow", groups: ["Alpha"] },
    ];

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

   
    it("no filters ⇒ returns enabled users mapped to names", async () => {
      const chain = makeUserFindChain(mockUsersRaw);

      req = mockReq({}, {}); // no query filters
      await getUsersWithGroups(req, res);

      expect(User.find).toHaveBeenCalledTimes(1);
      const queryArg = User.find.mock.calls[0][0];
      expect(queryArg).toMatchObject({ enabled: true });
      expect(queryArg.groups).toBeUndefined();

      expect(chain.select).toHaveBeenCalledWith(
        "firstName lastName email groups"
      );
      expect(chain.populate).toHaveBeenCalledWith("groups", "name _id");
      expect(chain.sort).toHaveBeenCalledWith({ lastName: 1, firstName: 1 });

      expect(res.json).toHaveBeenCalledWith(expectedMapped);
    });

  
    it("filter by groupId ⇒ adds groups: <id> to query", async () => {
      const chain = makeUserFindChain(mockUsersRaw);

      req = mockReq({}, { groupId: "g1" });
      await getUsersWithGroups(req, res);

      const queryArg = User.find.mock.calls[0][0];
      expect(queryArg).toMatchObject({ enabled: true, groups: "g1" });

      expect(chain.select).toHaveBeenCalledWith(
        "firstName lastName email groups"
      );
      expect(chain.populate).toHaveBeenCalledWith("groups", "name _id");

      expect(res.json).toHaveBeenCalledWith(expectedMapped);
    });

 
    it("filter by groupName ⇒ resolves to groupId and queries users", async () => {
     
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

    
    it("500 when User.find chain fails", async () => {
      makeUserFindChain(null, new Error("user read error"));

      req = mockReq({}, {}); // no filter
      await getUsersWithGroups(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Failed to fetch users with groups",
      });
    });

 
    it("500 when Group.findOne (by name) fails", async () => {
      const findOneChain = {
        select: jest.fn().mockRejectedValue(new Error("group read error")),
      };
      Group.findOne.mockReturnValue(findOneChain);

      req = mockReq({}, { groupName: "Alpha" });
      await getUsersWithGroups(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Failed to fetch users with groups",
      });
    });
  });


  describe("updateGroup", () => {
   // Test: Success ⇒ returns updated group.
    it("returns updated group on success", async () => {
      const updated = { _id: "g1", name: "NewName" };
      Group.findByIdAndUpdate.mockResolvedValue(updated);

      const req = mockReq({ name: "NewName" }, {}, { groupId: "g1" });
      const res = mockRes();
      await updateGroup(req, res);

      expect(Group.findByIdAndUpdate).toHaveBeenCalledWith(
        "g1",
        { name: "NewName" },
        { new: true, runValidators: true }
      );
      expect(res.json).toHaveBeenCalledWith(updated);
    });

   // Test: Responds 404 when group not found.
    it("404 when group not found", async () => {
      Group.findByIdAndUpdate.mockResolvedValue(null);

      const req = mockReq({ name: "X" }, {}, { groupId: "bad" });
      const res = mockRes();
      await updateGroup(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Group not found" });
    });

    // Test: Responds 500 when query throws.
    it("500 when update throws", async () => {
      Group.findByIdAndUpdate.mockRejectedValue(new Error("db fail"));

      const req = mockReq({ name: "X" }, {}, { groupId: "g1" });
      const res = mockRes();
      await updateGroup(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Failed to update group name",
      });
    });
  });

 
  describe("addUserToGroup", () => {
  // Test: Success ⇒ returns updated user after adding group.
    it("success ⇒ returns updated user", async () => {
      const updatedUser = { _id: "u1", groups: [{ _id: "g1", name: "Alpha" }] };
      const chain = { populate: jest.fn().mockResolvedValue(updatedUser) };
      User.findByIdAndUpdate.mockReturnValue(chain);

      const req = mockReq({}, {}, { userId: "u1", groupId: "g1" });
      const res = mockRes();
      await addUserToGroup(req, res);

      expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
        "u1",
        { $addToSet: { groups: "g1" } },
        { new: true }
      );
      expect(chain.populate).toHaveBeenCalledWith("groups", "name");
      expect(res.json).toHaveBeenCalledWith(updatedUser);
    });

    // Test: Responds 404 when user not found.
    it("404 when user not found", async () => {
      const chain = { populate: jest.fn().mockResolvedValue(null) };
      User.findByIdAndUpdate.mockReturnValue(chain);

      const req = mockReq({}, {}, { userId: "bad", groupId: "g1" });
      const res = mockRes();
      await addUserToGroup(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "User not found" });
    });

    // Test: Responds 500 when query throws.
    it("500 when query throws", async () => {
      const chain = {
        populate: jest.fn().mockRejectedValue(new Error("fail")),
      };
      User.findByIdAndUpdate.mockReturnValue(chain);

      const req = mockReq({}, {}, { userId: "u1", groupId: "g1" });
      const res = mockRes();
      await addUserToGroup(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Failed to add user to group",
      });
    });
  });

// Remove user from group
  describe("removeUserFromGroup", () => {
    // Test: Success ⇒ returns updated user after removing group.
    it("success ⇒ returns updated user", async () => {
      const updatedUser = { _id: "u1", groups: [] };
      const chain = { populate: jest.fn().mockResolvedValue(updatedUser) };
      User.findByIdAndUpdate.mockReturnValue(chain);

      const req = mockReq({}, {}, { userId: "u1", groupId: "g1" });
      const res = mockRes();
      await removeUserFromGroup(req, res);

      expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
        "u1",
        { $pull: { groups: "g1" } },
        { new: true }
      );
      expect(chain.populate).toHaveBeenCalledWith("groups", "name");
      expect(res.json).toHaveBeenCalledWith(updatedUser);
    });

    // Test: Responds 404 when user not found.
    it("404 when user not found", async () => {
      const chain = { populate: jest.fn().mockResolvedValue(null) };
      User.findByIdAndUpdate.mockReturnValue(chain);

      const req = mockReq({}, {}, { userId: "bad", groupId: "g1" });
      const res = mockRes();
      await removeUserFromGroup(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "User not found" });
    });

    // Test: Responds 500 when query throws.
    it("500 when DB error", async () => {
      const chain = { populate: jest.fn().mockRejectedValue(new Error("err")) };
      User.findByIdAndUpdate.mockReturnValue(chain);

      const req = mockReq({}, {}, { userId: "u1", groupId: "g1" });
      const res = mockRes();
      await removeUserFromGroup(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Failed to remove user from group",
      });
    });
  });

  // deleteGroupAndCleanup
  describe("deleteGroupAndCleanup", () => {
    // Test: Success ⇒ removes group from users and deletes group.
    it("success ⇒ removes from users and deletes group", async () => {
      User.updateMany.mockResolvedValue({ modifiedCount: 2 });
      Group.deleteOne.mockResolvedValue({ deletedCount: 1 });

      const req = mockReq({}, {}, { groupId: "g1" });
      const res = mockRes();
      await deleteGroupAndCleanup(req, res);

      expect(User.updateMany).toHaveBeenCalledWith(
        { groups: "g1" },
        { $pull: { groups: "g1" } }
      );
      expect(Group.deleteOne).toHaveBeenCalledWith({ _id: "g1" });
      expect(res.json).toHaveBeenCalledWith({
        ok: true,
        removedFromUsers: 2,
        deletedGroupId: "g1",
      });
    });

   // Test: Responds 404 when group not found.
    it("404 when group not found", async () => {
      User.updateMany.mockResolvedValue({ modifiedCount: 0 });
      Group.deleteOne.mockResolvedValue({ deletedCount: 0 });

      const req = mockReq({}, {}, { groupId: "bad" });
      const res = mockRes();
      await deleteGroupAndCleanup(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Group not found" });
    });

    // Test: Responds 500 when DB throws.
    it("500 when DB throws", async () => {
      User.updateMany.mockRejectedValue(new Error("fail"));

      const req = mockReq({}, {}, { groupId: "g1" });
      const res = mockRes();
      await deleteGroupAndCleanup(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Failed to delete group",
      });
    });
  });

    // getUnassignedUsers
    describe("getUnassignedUsers", () => {
    const mockUsers = [
      {
        _id: "u1",
        firstName: "A",
        lastName: "Z",
        email: "a@a.com",
        groups: [],
      },
      {
        _id: "u2",
        firstName: "B",
        lastName: "Y",
        email: "b@b.com",
        groups: [],
      },
    ];

    const expected = mockUsers.map((u) => ({
      _id: u._id,
      firstName: u.firstName,
      lastName: u.lastName,
      groups: [],
    }));

    // Helper chain for User.find().select().sort().lean()
    const makeFindChain = (resolved, rejectErr) => {
      const chain = {
        select: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        lean: rejectErr
          ? jest.fn().mockRejectedValue(rejectErr)
          : jest.fn().mockResolvedValue(resolved),
      };
      User.find.mockReturnValue(chain);
      return chain;
    };

    // Test: Success ⇒ returns mapped unassigned users
    it("success ⇒ returns mapped unassigned users", async () => {
      const chain = makeFindChain(mockUsers);

      const req = mockReq();
      const res = mockRes();
      await getUnassignedUsers(req, res);

      expect(User.find).toHaveBeenCalledWith({
        groups: { $size: 0 },
        enabled: true,
      });
      expect(chain.select).toHaveBeenCalledWith(
        "firstName lastName email groups"
      );
      expect(chain.sort).toHaveBeenCalledWith({ lastName: 1, firstName: 1 });
      expect(res.json).toHaveBeenCalledWith(expected);
    });

    // Test: 500 when query failsS
    it("500 when query fails", async () => {
      makeFindChain(null, new Error("fail"));

      const req = mockReq();
      const res = mockRes();
      await getUnassignedUsers(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Failed to fetch unassigned users",
      });
    });
  });
});
