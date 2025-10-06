const { createUser } = require("../controllers/userController");
const User = require("../models/userModel");
const { validationResult } = require("express-validator");

// Mock models and validator
jest.mock("../models/userModel");
jest.mock("express-validator", () => ({
  validationResult: jest.fn(),
}));

// --- Helper mocks ---
const mockReq = (body = {}) => ({ body });
const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnThis();
  res.json = jest.fn().mockReturnThis();
  return res;
};

describe("userController.createUser", () => {
  let req, res;
  const fakeId = "u1";
  const baseUser = {
    firstName: "John",
    lastName: "Doe",
    email: "John.Doe@example.com",
    dob: "2000-01-01",
    groupId: "g1",
    instructorId: "i1",
  };

  beforeEach(() => {
    jest.clearAllMocks();
    res = mockRes();
  });

  // ==========================================================
  // 1. Invalid input (validation errors)
  // ==========================================================
  it("400 when validation errors are present", async () => {
    validationResult.mockReturnValue({
      isEmpty: () => false,
      array: () => [{ msg: "Invalid email" }],
    });

    req = mockReq(baseUser);
    await createUser(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Invalid input",
      errors: [{ msg: "Invalid email" }],
    });
    expect(User.findOne).not.toHaveBeenCalled();
  });

  // ==========================================================
  // 2. Email already exists
  // ==========================================================
  it("409 when email already exists", async () => {
    validationResult.mockReturnValue({ isEmpty: () => true });

    const findOneChain = { lean: jest.fn().mockResolvedValue({ _id: fakeId }) };
    User.findOne.mockReturnValue(findOneChain);

    req = mockReq(baseUser);
    await createUser(req, res);

    expect(User.findOne).toHaveBeenCalledWith({ email: baseUser.email });
    expect(findOneChain.lean).toHaveBeenCalledTimes(1);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ message: "Email already exists" });
  });

  // ==========================================================
  // 3. Success — user created & populated
  // ==========================================================
  it("201 when user created successfully", async () => {
    validationResult.mockReturnValue({ isEmpty: () => true });

    const findOneChain = { lean: jest.fn().mockResolvedValue(null) };
    User.findOne.mockReturnValue(findOneChain);

    const mockSavedUser = { _id: fakeId };
    const saveFn = jest.fn().mockResolvedValue(mockSavedUser);
    User.mockImplementation((doc) => ({ ...doc, save: saveFn }));

    const populateChain = {
      populate: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue({
        _id: fakeId,
        firstName: baseUser.firstName,
        lastName: baseUser.lastName,
        email: baseUser.email.toLowerCase(),
        dob: baseUser.dob,
        groups: [{ name: "Alpha" }],
        instructor: baseUser.instructorId,
      }),
    };
    User.findById = jest.fn().mockReturnValue(populateChain);

    req = mockReq(baseUser);
    await createUser(req, res);

    expect(User).toHaveBeenCalledWith({
      firstName: "John",
      lastName: "Doe",
      email: "john.doe@example.com",
      dob: "2000-01-01",
      groups: ["g1"],
      instructor: "i1",
    });
    expect(saveFn).toHaveBeenCalledTimes(1);
    expect(User.findById).toHaveBeenCalledWith(fakeId);
    expect(populateChain.populate).toHaveBeenCalledWith("groups", "name");
    expect(populateChain.lean).toHaveBeenCalled();

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      id: fakeId,
      firstName: "John",
      lastName: "Doe",
      email: "john.doe@example.com",
      dob: "2000-01-01",
      groups: ["Alpha"],
      instructor: "i1",
    });
  });

  // ==========================================================
  // 4. Internal server error during save
  // ==========================================================
  it("500 when save throws an error", async () => {
    validationResult.mockReturnValue({ isEmpty: () => true });

    const findOneChain = { lean: jest.fn().mockResolvedValue(null) };
    User.findOne.mockReturnValue(findOneChain);

    User.mockImplementation(() => ({
      save: jest.fn().mockRejectedValue(new Error("DB error")),
    }));

    req = mockReq(baseUser);
    await createUser(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: "Server error while creating user",
    });
  });

  // ==========================================================
  // 5. Internal server error during duplicate check
  // ==========================================================
  it("500 when findOne throws an error", async () => {
    validationResult.mockReturnValue({ isEmpty: () => true });

    const findOneChain = { lean: jest.fn().mockRejectedValue(new Error("broken")) };
    User.findOne.mockReturnValue(findOneChain);

    req = mockReq(baseUser);
    await createUser(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: "Server error while creating user",
    });
  });
});
