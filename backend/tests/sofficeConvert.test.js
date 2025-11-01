const os = require("os");
const path = require("path");
const fsp = require("fs/promises");
const child_process = require("child_process");
// Mock child_process.spawn
jest.spyOn(child_process, "spawn").mockImplementation((cmd, args, opts) => {
  const events = {};
  const proc = {
    stdout: { on: () => {} },
    stderr: { on: () => {} },
    on: (ev, cb) => {
      events[ev] = cb;
    },
    kill: () => {},
  };
  setImmediate(() => {
    if (events.close) events.close(0);
  });
  return proc;
});
// Import sofficeConvert utilities
const {
  ensureTmpDir,
  rimraf,
  sofficeConvertToPngs,
} = require("../utils/sofficeConvert");
// Tests for sofficeConvert utilities
describe("sofficeConvert utils", () => {
  test("ensureTmpDir creates a directory with prefix", async () => {
    const tmp = await ensureTmpDir("pptconv-test-");
    expect(tmp).toContain(os.tmpdir());

    await fsp.writeFile(path.join(tmp, "t.txt"), "x");
    await rimraf(tmp);
  });
// Test sofficeConvertToPngs normal operation
  test("sofficeConvertToPngs renames generated pngs and returns list", async () => {
    const tmpBase = path.join(os.tmpdir(), `pptconv-test-${Date.now()}`);
    const outDir = path.join(tmpBase, "out");
    await fsp.mkdir(outDir, { recursive: true });

    const srcPath = path.join(tmpBase, "in.pptx");
    await fsp.writeFile(srcPath, "pptx");

    const pdfName = path.basename(srcPath, path.extname(srcPath)) + ".pdf";
    const pdfPath = path.join(outDir, pdfName);
    await fsp.writeFile(pdfPath, "pdf content");

    await fsp.writeFile(path.join(outDir, "slide-1.png"), Buffer.from([1]));
    await fsp.writeFile(path.join(outDir, "slide-2.png"), Buffer.from([2]));

    const generated = await sofficeConvertToPngs(srcPath, outDir, { dpi: 72 });
    expect(Array.isArray(generated)).toBe(true);
    expect(generated.length).toBeGreaterThanOrEqual(2);

    const exists0 = await fsp.stat(path.join(outDir, "slide-000.png"));
    expect(exists0.isFile()).toBe(true);
    await rimraf(tmpBase);
  });
// Test when no PDF is produced
  test("sofficeConvertToPngs throws when no pdf produced", async () => {
    const tmpBase = path.join(os.tmpdir(), `pptconv-test-${Date.now()}`);
    const outDir = path.join(tmpBase, "out");
    await fsp.mkdir(outDir, { recursive: true });
    const srcPath = path.join(tmpBase, "in2.pptx");
    await fsp.writeFile(srcPath, "pptx");

    await expect(sofficeConvertToPngs(srcPath, outDir)).rejects.toThrow(
      /LibreOffice did not produce a PDF file/
    );

    await rimraf(tmpBase);
  });
// Test rimraf on non-existent path
  test("rimraf safely ignores non-existent paths", async () => {
    // Should not throw even if target doesn't exist
    await expect(rimraf("/non/existent/path")).resolves.toBeUndefined();
  });
// Test sofficeConvertToPngs fallback for PDF detection
  test("sofficeConvertToPngs handles fallback PDF file detection", async () => {
    const tmpBase = path.join(os.tmpdir(), `pptconv-fallback-${Date.now()}`);
    const outDir = path.join(tmpBase, "out");
    await fsp.mkdir(outDir, { recursive: true });
    const srcPath = path.join(tmpBase, "slides.pptx");
    await fsp.writeFile(srcPath, "pptx");

    // Create a lowercase PDF file to simulate LibreOffice odd output
    await fsp.writeFile(path.join(outDir, "slides_low.pdf"), "pdf");

    // Create dummy PNG files for renaming
    await fsp.writeFile(path.join(outDir, "slide-1.png"), Buffer.from([1]));
    await fsp.writeFile(path.join(outDir, "slide-2.png"), Buffer.from([2]));

    const result = await sofficeConvertToPngs(srcPath, outDir, { dpi: 72 });
    expect(result.some((f) => f.endsWith("slide-000.png"))).toBe(true);

    await rimraf(tmpBase);
  });
// Test empty PDF handling
  test("sofficeConvertToPngs throws when generated PDF is empty", async () => {
    const tmpBase = path.join(os.tmpdir(), `pptconv-empty-${Date.now()}`);
    const outDir = path.join(tmpBase, "out");
    await fsp.mkdir(outDir, { recursive: true });
    const srcPath = path.join(tmpBase, "empty.pptx");
    await fsp.writeFile(srcPath, "pptx");

    const pdfPath = path.join(outDir, "empty.pdf");
    await fsp.writeFile(pdfPath, Buffer.alloc(0)); // empty PDF

    await expect(sofficeConvertToPngs(srcPath, outDir)).rejects.toThrow(
      /empty PDF/
    );

    await rimraf(tmpBase);
  });
// Tests for run() error and timeout behaviours
  describe("run() error and timeout behaviours", () => {
    afterEach(() => {
      jest.resetModules();
      delete process.env.SOFFICE_TIMEOUT_MS;
      jest.useRealTimers();
    });

    test("soffice run rejects on spawn error", async () => {
      jest.resetModules();

      jest.doMock("child_process", () => ({
        spawn: (cmd, args, opts) => {
          const events = {};
          const proc = {
            stdout: { on: () => {} },
            stderr: { on: () => {} },
            on: (ev, cb) => {
              events[ev] = cb;
            },
            kill: () => {},
          };
          setImmediate(() => {
            if (events.error) events.error(new Error("spawn-failed"));
          });
          return proc;
        },
      }));

      const { sofficeConvertToPngs } = require("../utils/sofficeConvert");
// Prepare temp dirs
      const tmpBase = path.join(os.tmpdir(), `pptconv-err-${Date.now()}`);
      const outDir = path.join(tmpBase, "out");
      await fsp.mkdir(outDir, { recursive: true });
      const srcPath = path.join(tmpBase, "in.pptx");
      await fsp.writeFile(srcPath, "pptx");

      await expect(sofficeConvertToPngs(srcPath, outDir)).rejects.toThrow(
        "spawn-failed"
      );
      await rimraf(tmpBase);
    });
// Test soffice run timeout
    test("soffice run rejects on non-zero exit code", async () => {
      jest.resetModules();
      jest.doMock("child_process", () => ({
        spawn: (cmd, args, opts) => {
          const events = {};
          const proc = {
            stdout: { on: () => {} },
            stderr: { on: () => {} },
            on: (ev, cb) => {
              events[ev] = cb;
            },
            kill: () => {},
          };

          setImmediate(() => {
            if (events.close) events.close(2);
          });
          return proc;
        },
      }));

      const { sofficeConvertToPngs } = require("../utils/sofficeConvert");

      const tmpBase = path.join(os.tmpdir(), `pptconv-exit-${Date.now()}`);
      const outDir = path.join(tmpBase, "out");
      await fsp.mkdir(outDir, { recursive: true });
      const srcPath = path.join(tmpBase, "in.pptx");
      await fsp.writeFile(srcPath, "pptx");

      await expect(sofficeConvertToPngs(srcPath, outDir)).rejects.toThrow(
        /exit 2/
      );
      await rimraf(tmpBase);
    });
  });
});
