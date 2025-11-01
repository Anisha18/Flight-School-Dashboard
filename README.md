# 🛫 Aviation Academy Project

A full-stack platform for course and student management built with **React** (frontend) and **Node.js + MongoDB** (backend).The Aviation Academy project is a full-stack e-learning and course management system designed for aviation institutions. It allows instructors and administrators to manage courses, students, media resources, and learning progress through a seamless web interface.

---

##  1. Repository Setup

You only need to **clone the repository once** — not separately for frontend and backend.

### Clone via SSH (recommended)
```bash
git clone git@github.com:rmit-computing-technologies/P000350SE-AviationAcademyProject.git
```

### Or clone via HTTPS
```bash
git clone https://github.com/rmit-computing-technologies/P000350SE-AviationAcademyProject.git
```

Then:
```bash
cd P000350SE-AviationAcademyProject
```

Project structure:
```
P000350SE-AviationAcademyProject/
 ├── backend/
 └── frontend/
```

---

##  2. Download and Install External Tools (Before Dependencies)

Before installing project dependencies, download and set up **LibreOffice** and **Poppler**.  
These tools are required for document conversions and PDF processing.

---

###  LibreOffice

**Purpose:** Used to handle and convert `.docx`, `.pptx`, and `.pdf` files.  
**Download:** [https://www.libreoffice.org/download/download/](https://www.libreoffice.org/download/download/)

#### Installation
Install normally using the installer for your OS.

#### Example path
```
C:\Program Files\LibreOffice\program\soffice.exe
```

#### Environment variable
```bash
LIBREOFFICE_PATH="C:\Program Files\LibreOffice\program\soffice.exe"
```

---

###  Poppler

**Purpose:** Used for reading and rendering PDF files.

**Download:**  
[https://github.com/oschwartz10612/poppler-windows/releases](https://github.com/oschwartz10612/poppler-windows/releases)

#### Installation Steps
1. Download the ZIP archive from the above link.  
2. Extract it to a permanent directory (for example `C:\poppler`).
3. Add the following folder to your **system PATH**:
   ```
   C:\poppler\Library\bin
   ```
4. Test in terminal:
   ```bash
   pdfinfo -v
   ```
   If Poppler is installed correctly, it will show version info.

#### Example environment variable
```bash
POPPLER_PATH="C:\poppler\Library\bin"
```

---

##  3. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file inside `/backend`:

```env
# ===========================
# MongoDB Configuration
# ===========================
MONGO_URI="mongodb+srv://<username>:<password>@aviationacademyclusture.b0orsx2.mongodb.net/AviationAcademyAppDb?retryWrites=true&w=majority"
MONGO_DB_NAME="AviationAcademyAppDb"

# Example (from Data.txt)
# MONGO_URI="mongodb+srv://dbadmin:dbadmin123@aviationacademyclusture.b0orsx2.mongodb.net/AviationAcademyAppDb?retryWrites=true&w=majority"

# ===========================
# MinIO Configuration
# ===========================
MINIO_ENDPOINT="161.33.69.57"
MINIO_PORT="9000"
MINIO_BUCKET="aviationacademy"
MINIO_ACCESS_KEY="<your-minio-access-key>"
MINIO_SECRET_KEY="<your-minio-secret-key>"

# Example (from Data.txt)
# MINIO_ACCESS_KEY="admin"
# MINIO_SECRET_KEY="Admin123"

# ===========================
# External Tools
# ===========================
LIBREOFFICE_PATH="C:\Program Files\LibreOffice\program\soffice.exe"
POPPLER_PATH="C:\poppler\Library\bin"
```

Start the backend server:
```bash
npm run dev
```

It usually runs on [http://localhost:5000](http://localhost:5000).

---

##  4. Frontend Setup

```bash
cd ../frontend
npm install
```

Run the React app:
```bash
npm start
```

Access the app on [http://localhost:3000](http://localhost:3000).

---

##  5. Unit Testing (Jest)

We use **Jest** for unit testing in both the frontend and backend.

---

###  Frontend Tests

Run tests:
```bash
npm test
```

Generate a coverage report:
```bash
npm run test:coverage
```



---

###  Backend Tests

Run tests:
```bash
npm test
```

Generate a coverage report:
```bash
npx jest --coverage
```



---

##  6. Example Combined `.env` File

```env
# MongoDB
MONGO_URI=mongodb+srv://dbadmin:dbadmin123@aviationacademyclusture.b0orsx2.mongodb.net/AviationAcademyAppDb?retryWrites=true&w=majority
MONGO_DB_NAME=AviationAcademyAppDb

# MinIO
MINIO_ENDPOINT=161.33.69.57
MINIO_PORT=9000
MINIO_BUCKET=aviationacademy
MINIO_ACCESS_KEY=admin
MINIO_SECRET_KEY=Admin123

# External Tools
LIBREOFFICE_PATH="C:\Program Files\LibreOffice\program\soffice.exe"
POPPLER_PATH="C:\poppler\Library\bin"
```

---

## 7. Developer Notes

- Ensure **MinIO** is running before performing file uploads.  
  Dashboard URL: `http://161.33.69.57:9000`
  - Example credentials: `admin / Admin123`

- **LibreOffice** and **Poppler** must be installed and accessible via system PATH.
- For any document or media feature testing, files are stored in MinIO bucket: `aviationacademy`.

---

##  8. Setup Flow Summary

1. **Download & install** LibreOffice and Poppler  
2. **Clone** the repository (once)  
3. **Setup backend**: create `.env`, install dependencies, run  
4. **Setup frontend**: install dependencies, run  
5. **Run unit tests** and verify coverage for both parts  

---

##  9. Technology Stack
1. **Frontend**: React 19, TypeScript 
2. **Backend**: Node.js, Express.js, Mongoose 
3. **Database**: MongoDB (Atlas Replica Set) 
4. **Storage**: MinIO Object Storage 
5. **Testing**: Jest 
6. **External Tools**: LibreOffice, Poppler 

---

2025 RMIT Computing Technologies — Aviation Academy Project
