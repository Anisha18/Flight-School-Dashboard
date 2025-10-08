const { createUser, updateStudentStatus } = require("../controllers/userController");
const User = require("../models/userModel");
const { validationResult } = require("express-validator");

// Mock models and validator
jest.mock("../models/userModel");
jest.mock("express-validator", () => ({
  validationResult: jest.fn(),
}));

// --- Helper mocks ---
const mockReq = (params = {}, body = {}) => ({
  params,
  body,
});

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
    email: "john.doe@example.com",
    dob: "2000-01-01",
    groupId: "g1",
    instructorId: "i1",
  };

  beforeEach(() => {
    jest.clearAllMocks();
    res = mockRes();
  });

  beforeAll(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterAll(() => {
    console.error.mockRestore();
  });

  // ==========================================================
  // createUser
  // ==========================================================
  it("400 when validation errors are present", async () => {
    validationResult.mockReturnValue({
      isEmpty: () => false,
      array: () => [{ msg: "Invalid email" }],
    });

    req = mockReq({}, baseUser);
    await createUser(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Invalid input",
      errors: [{ msg: "Invalid email" }],
    });
    expect(User.findOne).not.toHaveBeenCalled();
  });

  it("409 when email already exists", async () => {
    validationResult.mockReturnValue({ isEmpty: () => true });

    const findOneChain = { lean: jest.fn().mockResolvedValue({ _id: fakeId }) };
    User.findOne.mockReturnValue(findOneChain);

    req = mockReq({}, baseUser);
    await createUser(req, res);

    expect(User.findOne).toHaveBeenCalledWith({ email: baseUser.email });
    expect(findOneChain.lean).toHaveBeenCalledTimes(1);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ message: "Email already exists" });
  });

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

    req = mockReq({}, baseUser);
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

  it("500 when save throws an error", async () => {
    validationResult.mockReturnValue({ isEmpty: () => true });

    const findOneChain = { lean: jest.fn().mockResolvedValue(null) };
    User.findOne.mockReturnValue(findOneChain);

    User.mockImplementation(() => ({
      save: jest.fn().mockRejectedValue(new Error("DB error")),
    }));

    req = mockReq({}, baseUser);
    await createUser(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: "Server error while creating user",
    });
  });

  it("500 when findOne throws an error", async () => {
    validationResult.mockReturnValue({ isEmpty: () => true });

    const findOneChain = { lean: jest.fn().mockRejectedValue(new Error("broken")) };
    User.findOne.mockReturnValue(findOneChain);

    req = mockReq({}, baseUser);
    await createUser(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: "Server error while creating user",
    });
  });
});

describe("userController.updateStudentStatus", () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    res = mockRes();
  });

  it("400 when enabled is not boolean", async () => {
    req = mockReq({ id: "u1" }, { enabled: "yes" });

    await updateStudentStatus(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "enabled must be true or false",
    });
    expect(User.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it("200 when student status updated to Active", async () => {
    const updatedUser = {
      _id: "u1",
      firstName: "Alice",
      lastName: "Smith",
      enabled: true,
    };

    const leanMock = jest.fn().mockResolvedValue(updatedUser);
    User.findByIdAndUpdate.mockReturnValue({ lean: leanMock });

    req = mockReq({ id: "u1" }, { enabled: true });

    await updateStudentStatus(req, res);

    expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
      "u1",
      { enabled: true },
      { new: true }
    );
    expect(leanMock).toHaveBeenCalled();

    expect(res.json).toHaveBeenCalledWith({
      message: "Student status updated to Active",
      student: {
        id: updatedUser._id,      // map _id to id
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        enabled: updatedUser.enabled,
      },
    });
  });

  it("200 when student status updated to Inactive", async () => {
    const updatedUser = {
      _id: "u2",
      firstName: "Bob",
      lastName: "Jones",
      enabled: false,
    };

    const leanMock = jest.fn().mockResolvedValue(updatedUser);
    User.findByIdAndUpdate.mockReturnValue({ lean: leanMock });

    req = mockReq({ id: "u2" }, { enabled: false });

    await updateStudentStatus(req, res);

    expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
      "u2",
      { enabled: false },
      { new: true }
    );
    expect(leanMock).toHaveBeenCalled();

    expect(res.json).toHaveBeenCalledWith({
      message: "Student status updated to Inactive",
      student: {
        id: updatedUser._id,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        enabled: updatedUser.enabled,
      },
    });
  });

  it("404 when student not found", async () => {
    const leanMock = jest.fn().mockResolvedValue(null);
    User.findByIdAndUpdate.mockReturnValue({ lean: leanMock });

    req = mockReq({ id: "u3" }, { enabled: true });

    await updateStudentStatus(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Student not found" });
  });

  it("500 when findByIdAndUpdate throws", async () => {
    const leanMock = jest.fn().mockRejectedValue(new Error("DB error"));
    User.findByIdAndUpdate.mockReturnValue({ lean: leanMock });

    req = mockReq({ id: "u4" }, { enabled: true });

    await updateStudentStatus(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: "Server error while updating status",
    });
  });
});