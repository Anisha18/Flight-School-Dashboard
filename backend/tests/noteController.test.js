const { getNote, addOrUpdateNote } = require("../controllers/noteController");

const StudentNote = require("../models/StudentNote");

jest.mock("../models/StudentNote");
// Mock request object
const mockReq = (params = {}, body = {}) => ({
  params,
  body,
});
// Mock response object
const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnThis();
  res.json = jest.fn().mockReturnThis();
  res.send = jest.fn().mockReturnThis();
  return res;
};
// Define mock data
const MOCK_USER_ID = "60c7283b5f90d10015b633d7";
const MOCK_AUTHOR_ID = "60c7283b5f90d10015b633d8";
const MOCK_NOTE_CONTENT = "This is a test note content.";
// Tests for noteController
describe("Note Controller Tests", () => {
  let req;
  let res;

  beforeEach(() => {
    jest.clearAllMocks();
    res = mockRes();
  });
// Tests for getNote
  describe("getNote", () => {
    it("should return the latest student note if one exists", async () => {
      const mockNote = {
        user: MOCK_USER_ID,
        content: MOCK_NOTE_CONTENT,
        _id: "60c7283b5f90d10015b633d9",
      };

      StudentNote.findOne.mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(mockNote),
      });

      req = mockReq({ userId: MOCK_USER_ID });

      await getNote(req, res);

      expect(StudentNote.findOne).toHaveBeenCalledWith({ user: MOCK_USER_ID });
      expect(res.json).toHaveBeenCalledWith(mockNote);
      expect(res.status).not.toHaveBeenCalled();
    });
// No note found case
    it("should return null if no student note is found", async () => {
      StudentNote.findOne.mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(null),
      });

      req = mockReq({ userId: MOCK_USER_ID });

      await getNote(req, res);

      expect(StudentNote.findOne).toHaveBeenCalledWith({ user: MOCK_USER_ID });
      expect(res.json).toHaveBeenCalledWith(null);
      expect(res.status).not.toHaveBeenCalled();
    });
// Server error case
    it("should handle server errors and return 500 status", async () => {
      const mockError = new Error("Database connection failed");

      StudentNote.findOne.mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        lean: jest.fn().mockRejectedValue(mockError),
      });

      const consoleErrorSpy = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});

      req = mockReq({ userId: MOCK_USER_ID });

      await getNote(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Server error while fetching note",
      });
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Error fetching note:",
        mockError
      );

      consoleErrorSpy.mockRestore();
    });
  });
// Tests for addOrUpdateNote
  describe("addOrUpdateNote", () => {
    it("should update an existing note and return the updated note", async () => {
      const mockUpdatedNote = {
        user: MOCK_USER_ID,
        content: "Updated Note Content",
        author: MOCK_AUTHOR_ID,
        _id: "60c7283b5f90d10015b633d9",
      };

      StudentNote.findOneAndUpdate.mockResolvedValue(mockUpdatedNote);

      req = mockReq(
        { userId: MOCK_USER_ID },
        { content: mockUpdatedNote.content, authorId: MOCK_AUTHOR_ID }
      );

      await addOrUpdateNote(req, res);
// Verify that findOneAndUpdate was called with correct parameters
      expect(StudentNote.findOneAndUpdate).toHaveBeenCalledWith(
        { user: MOCK_USER_ID },
        { content: mockUpdatedNote.content, author: MOCK_AUTHOR_ID },
        { new: true, upsert: true }
      );
      expect(res.json).toHaveBeenCalledWith(mockUpdatedNote);
      expect(res.status).not.toHaveBeenCalled();
    });
//q Test for creating a new note
    it("should create a new note (upsert) and return the new note", async () => {
      const mockNewNote = {
        user: MOCK_USER_ID,
        content: MOCK_NOTE_CONTENT,
        author: MOCK_AUTHOR_ID,
        _id: "60c7283b5f90d10015b633d9",
      };

      StudentNote.findOneAndUpdate.mockResolvedValue(mockNewNote);

      req = mockReq(
        { userId: MOCK_USER_ID },
        { content: MOCK_NOTE_CONTENT, authorId: MOCK_AUTHOR_ID }
      );

      await addOrUpdateNote(req, res);

      expect(StudentNote.findOneAndUpdate).toHaveBeenCalledWith(
        { user: MOCK_USER_ID },
        { content: MOCK_NOTE_CONTENT, author: MOCK_AUTHOR_ID },
        { new: true, upsert: true }
      );
      expect(res.json).toHaveBeenCalledWith(mockNewNote);
      expect(res.status).not.toHaveBeenCalled();
    });

    it("should handle server errors and return 500 status", async () => {
      const mockError = new Error("Validation failed");

      StudentNote.findOneAndUpdate.mockRejectedValue(mockError);

      const consoleErrorSpy = jest
        .spyOn(console, "error")
        .mockImplementation(() => {});

      req = mockReq(
        { userId: MOCK_USER_ID },
        { content: MOCK_NOTE_CONTENT, authorId: MOCK_AUTHOR_ID }
      );

      await addOrUpdateNote(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Server error while saving note",
      });
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Error saving note:",
        mockError
      );

      consoleErrorSpy.mockRestore();
    });
  });
});
