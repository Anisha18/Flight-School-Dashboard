const os = require('os');
const path = require('path');
const fsp = require('fs/promises');
const child_process = require('child_process');


jest.spyOn(child_process, 'spawn').mockImplementation((cmd, args, opts) => {
  const events = {};
  const proc = {
    stdout: { on: () => {} },
    stderr: { on: () => {} },
    on: (ev, cb) => { events[ev] = cb; },
    kill: () => {},
  };
  setImmediate(() => { if (events.close) events.close(0); });
  return proc;
});

const { ensureTmpDir, rimraf, sofficeConvertToPngs } = require('../utils/sofficeConvert');

describe('sofficeConvert utils', () => {
  test('ensureTmpDir creates a directory with prefix', async () => {
    const tmp = await ensureTmpDir('pptconv-test-');
    expect(tmp).toContain(os.tmpdir());
    
    await fsp.writeFile(path.join(tmp, 't.txt'), 'x');
    await rimraf(tmp);
  });

  test('sofficeConvertToPngs renames generated pngs and returns list', async () => {
    const tmpBase = path.join(os.tmpdir(), `pptconv-test-${Date.now()}`);
    const outDir = path.join(tmpBase, 'out');
    await fsp.mkdir(outDir, { recursive: true });

    const srcPath = path.join(tmpBase, 'in.pptx');
    await fsp.writeFile(srcPath, 'pptx');


    const pdfName = path.basename(srcPath, path.extname(srcPath)) + '.pdf';
    const pdfPath = path.join(outDir, pdfName);
    await fsp.writeFile(pdfPath, 'pdf content');

  
    await fsp.writeFile(path.join(outDir, 'slide-1.png'), Buffer.from([1]));
    await fsp.writeFile(path.join(outDir, 'slide-2.png'), Buffer.from([2]));

    const generated = await sofficeConvertToPngs(srcPath, outDir, { dpi: 72 });
    expect(Array.isArray(generated)).toBe(true);
    expect(generated.length).toBeGreaterThanOrEqual(2);
  
    const exists0 = await fsp.stat(path.join(outDir, 'slide-000.png'));
    expect(exists0.isFile()).toBe(true);
    await rimraf(tmpBase);
  });

  test('sofficeConvertToPngs throws when no pdf produced', async () => {
    const tmpBase = path.join(os.tmpdir(), `pptconv-test-${Date.now()}`);
    const outDir = path.join(tmpBase, 'out');
    await fsp.mkdir(outDir, { recursive: true });
    const srcPath = path.join(tmpBase, 'in2.pptx');
    await fsp.writeFile(srcPath, 'pptx');


    await expect(sofficeConvertToPngs(srcPath, outDir)).rejects.toThrow(/LibreOffice did not produce a PDF file/);

    await rimraf(tmpBase);
  });

  describe('run() error and timeout behaviours', () => {
    afterEach(() => {
    
      jest.resetModules();
      delete process.env.SOFFICE_TIMEOUT_MS;
      jest.useRealTimers();
    });

    test('soffice run rejects on spawn error', async () => {
      jest.resetModules();
     
      jest.doMock('child_process', () => ({
        spawn: (cmd, args, opts) => {
          const events = {};
          const proc = {
            stdout: { on: () => {} },
            stderr: { on: () => {} },
            on: (ev, cb) => { events[ev] = cb; },
            kill: () => {},
          };
          setImmediate(() => {
            if (events.error) events.error(new Error('spawn-failed'));
          });
          return proc;
        }
      }));

      const { sofficeConvertToPngs } = require('../utils/sofficeConvert');

      const tmpBase = path.join(os.tmpdir(), `pptconv-err-${Date.now()}`);
      const outDir = path.join(tmpBase, 'out');
      await fsp.mkdir(outDir, { recursive: true });
      const srcPath = path.join(tmpBase, 'in.pptx');
      await fsp.writeFile(srcPath, 'pptx');

      await expect(sofficeConvertToPngs(srcPath, outDir)).rejects.toThrow('spawn-failed');
      await rimraf(tmpBase);
    });

    test('soffice run rejects on non-zero exit code', async () => {
      jest.resetModules();
      jest.doMock('child_process', () => ({
        spawn: (cmd, args, opts) => {
          const events = {};
          const proc = {
            stdout: { on: () => {} },
            stderr: { on: () => {} },
            on: (ev, cb) => { events[ev] = cb; },
            kill: () => {},
          };
          
          setImmediate(() => { if (events.close) events.close(2); });
          return proc;
        }
      }));

      const { sofficeConvertToPngs } = require('../utils/sofficeConvert');

      const tmpBase = path.join(os.tmpdir(), `pptconv-exit-${Date.now()}`);
      const outDir = path.join(tmpBase, 'out');
      await fsp.mkdir(outDir, { recursive: true });
      const srcPath = path.join(tmpBase, 'in.pptx');
      await fsp.writeFile(srcPath, 'pptx');

      await expect(sofficeConvertToPngs(srcPath, outDir)).rejects.toThrow(/exit 2/);
      await rimraf(tmpBase);
    });

    
  });
});
