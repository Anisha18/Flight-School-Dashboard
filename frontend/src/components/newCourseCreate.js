import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "../css/newCourseCreate.css";

export default function NewCourseCreate() {
  const API_BASE = process.env.REACT_APP_API_BASE;

  const [courseTitle, setCourseTitle] = useState("");
  const [moduleTitle, setModuleTitle] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const navigate = useNavigate();

  const [groups, setGroups] = useState([]); // fetched groups
  const [selectedGroups, setSelectedGroups] = useState([]); // store group IDs

  // 🔵 Fetch groups from API
  useEffect(() => {
    axios
      .get(`${API_BASE}/api/groups`)
      .then((res) => {
        console.log("Groups from API:", res.data); // debug
        setGroups(res.data);
      })
      .catch((err) => {
        console.error("Error fetching groups:", err);
      });
  }, [API_BASE]);

  // Toggle group selection
  const handleGroupClick = (groupId) => {
    setSelectedGroups((prev) =>
      prev.includes(groupId)
        ? prev.filter((id) => id !== groupId)
        : [...prev, groupId]
    );
  };

  // 🔵 Create Course
  const handleCreateCourse = async () => {
    try {
      const res = await axios.post(`${API_BASE}/api/course`, {
        title: courseTitle,
        moduleTitle,
        lessonTitle,
        accessGroups: selectedGroups, // ✅ send selected group IDs
      });

      console.log("Course created:", res.data);
      alert(" Course created successfully!");
      // reset form
      setCourseTitle("");
      setModuleTitle("");
      setLessonTitle("");
      setSelectedGroups([]);
      navigate("/media");
    } catch (error) {
      console.error("Error creating course:", error);
      alert("Error creating course");
    }
  };

  return (
    <div className="dashboard-fsl">
      <div className="dashboard-container-fsl">
        <div className="dashboard-header-fsl">
          <h3
            className="text-xl font-semibold"
            style={{
              fontFamily: "Montserrat, sans-serif",
              fontWeight: 700,
              fontSize: "24px",
              lineHeight: "26px",
              marginTop: "44px",
            }}
          >
            Flight School Library
          </h3>
        </div>

        <div className="course-edit-container-ncc">
          {/* Course Title Section */}
          <div className="course-title-section-ncc">
            <div className="course-title-header-ncc">
              <h2 className="section-header-ncc">Course Title</h2>
              <button
                className="save-course-btn-ncc"
                onClick={handleCreateCourse}
              >
                Create Course
              </button>
            </div>

            <div className="modules-list-ncc">
              <div className="module-item-ncc">
                <input
                  type="text"
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                  className="course-title-input-ncc"
                  placeholder="Please enter course title..."
                />
              </div>
            </div>
          </div>

          {/* Student Access Groups Section */}
          <div className="access-groups-section-ncc">
            <h2 className="section-header-ncc">Student Access Groups</h2>
            <div className="groups-tags-container-ncc">
              {groups.length > 0 ? (
                groups.map((group) => (
                  <span
                    key={group._id}
                    className={`group-tag-ncc ${
                      selectedGroups.includes(group._id) ? "selected" : ""
                    }`}
                    onClick={() => handleGroupClick(group._id)}
                  >
                    {/* safe render */}
                    {typeof group.name === "string"
                      ? group.name
                      : JSON.stringify(group.name)}
                  </span>
                ))
              ) : (
                <p>Loading groups...</p>
              )}
            </div>
          </div>

          {/* Upload Section */}
          <div className="modules-section-ncc">
            <h2 className="section-header-ncc">Upload</h2>
            <div className="modules-list-ncc">
              <div className="upload-button-container-ncc">
                <button className="upload-button-ncc">
                  <div className="upload-text-main-ncc">
                    Drag and Drop or Click to upload
                  </div>
                  <div className="upload-text-sub-ncc">
                    Accepted File Type: mp4, pdf, pptx
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* Module Section */}
          <div className="modules-section-ncc">
            <h2 className="section-header-ncc">Module Title</h2>
            <div className="modules-list-ncc">
              <div className="module-item-ncc">
                <input
                  type="text"
                  value={moduleTitle}
                  onChange={(e) => setModuleTitle(e.target.value)}
                  className="course-title-input-ncc"
                  placeholder="e.g. Pre Solo"
                />
              </div>
            </div>
          </div>

          {/* Lesson Title Section */}
          <div className="lessons-section-ncc">
            <h2 className="section-header-ncc">Lesson Title</h2>
            <div className="modules-list-ncc">
              <div className="module-item-ncc">
                <input
                  type="text"
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                  className="course-title-input-ncc"
                  placeholder="e.g. Medium Level Turns"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
