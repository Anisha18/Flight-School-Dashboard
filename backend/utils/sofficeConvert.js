const { spawn } = require("child_process");
const fs = require("fs");
const fsp = require("fs/promises");
const path = require("path");
const os = require("os");
const crypto = require("crypto");

/** Safe runner with logging; rejects on non-zero exit code */
function run(cmd, args, { cwd, timeoutMs } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd, shell: false });
    let stdout = "";
    let stderr = "";
    let killed = false;

    const to = timeoutMs
      ? setTimeout(() => {
          killed = true;
          try {
            p.kill("SIGKILL");
          } catch {}
        }, timeoutMs)
      : null;

    p.stdout.on("data", (b) => (stdout += b.toString()));
    p.stderr.on("data", (b) => (stderr += b.toString()));

    p.on("error", (err) => {
      if (to) clearTimeout(to);
      reject(err);
    });

    p.on("close", (code) => {
      if (to) clearTimeout(to);
      if (killed) {
        return reject(new Error(`[${cmd}] timed out after ${timeoutMs}ms`));
      }
      if (code !== 0) {
        const e = new Error(
          `[${cmd}] exit ${code}\nstdout:\n${stdout}\nstderr:\n${stderr}`
        );
        e.code = code;
        return reject(e);
      }
      resolve({ stdout, stderr });
    });
  });
}

/** Ensure tmp dir with a predictable prefix */
async function ensureTmpDir(prefix = "pptconv-") {
  const base = path.join(os.tmpdir(), prefix + crypto.randomUUID());
  await fsp.mkdir(base, { recursive: true });
  return base;
}

/** Cross-platform rimraf */
async function rimraf(target) {
  try {
    await fsp.rm(target, { recursive: true, force: true });
  } catch {}
}

/**
 * Convert PPT/PPTX -> (1) PDF with soffice, then (2) PNGs with pdftoppm
 * @param {string} srcPath full path to .ppt/.pptx
 * @param {string} outDir directory where PNGs should be written
 * @param {{dpi?: number}} opts
 * @returns {Promise<string[]>} absolute paths to generated PNGs, sorted
 */
async function sofficeConvertToPngs(srcPath, outDir, opts = {}) {
  const SOFFICE =
    process.env.SOFFICE_BIN || process.env.LIBREOFFICE_PATH || "soffice";
  const PDFTOPPM = process.env.PDFTOPPM_BIN || "pdftoppm";
  const timeoutMs = Number(process.env.SOFFICE_TIMEOUT_MS || 180000);
  const dpi = Number(opts.dpi || 150);

  await fsp.mkdir(outDir, { recursive: true });

  // 1) LibreOffice -> PDF (all slides)
  const pdfName = path.basename(srcPath, path.extname(srcPath)) + ".pdf";
  const pdfPath = path.join(outDir, pdfName);

  // LibreOffice writes output into --outdir; it preserves base name.
  await run(
    SOFFICE,
    [
      "--headless",
      "--invisible",
      "--nocrashreport",
      "--nodefault",
      "--nologo",
      "--nofirststartwizard",
      "--convert-to",
      "pdf",
      "--outdir",
      outDir,
      srcPath,
    ],
    { timeoutMs }
  );

  // sanity check
  let pdfStat;
  try {
    pdfStat = await fsp.stat(pdfPath);
  } catch {
    // sometimes LO writes lowercase/uppercase weirdness; find the single PDF that appeared
    const files = await fsp.readdir(outDir);
    const fallback = files.find((f) => f.toLowerCase().endsWith(".pdf"));
    if (fallback) {
      pdfStat = await fsp.stat(path.join(outDir, fallback));
      if (!pdfStat.isFile())
        throw new Error("LibreOffice did not produce a PDF file");
      // rename so next steps know the name
      await fsp.rename(path.join(outDir, fallback), pdfPath);
    } else {
      throw new Error("LibreOffice did not produce a PDF file");
    }
  }

  if (!pdfStat.isFile() || pdfStat.size === 0) {
    throw new Error("LibreOffice produced an empty PDF");
  }

  // 2) Poppler pdftoppm -> slide-000.png, slide-001.png, ...
  // pdftoppm out pattern: <prefix>-1.png, <prefix>-2.png, ...
  const prefix = path.join(outDir, "slide");
  await run(PDFTOPPM, ["-png", "-r", String(dpi), pdfPath, prefix], {
    timeoutMs,
  });

  // collect and normalize (zero-pad to 3 digits)
  const files = await fsp.readdir(outDir);
  const pngs = files
    .filter((f) => /^slide-\d+\.png$/i.test(f))
    .sort((a, b) => {
      const na = parseInt(a.match(/-(\d+)\.png$/i)[1], 10);
      const nb = parseInt(b.match(/-(\d+)\.png$/i)[1], 10);
      return na - nb;
    });

  // rename to slide-000.png style for consistency
  const renamed = [];
  for (let i = 0; i < pngs.length; i++) {
    const from = path.join(outDir, pngs[i]);
    const to = path.join(outDir, `slide-${String(i).padStart(3, "0")}.png`);
    await fsp.rename(from, to);
    renamed.push(to);
  }
  return renamed;
}

module.exports = {
  ensureTmpDir,
  rimraf,
  sofficeConvertToPngs,
};
