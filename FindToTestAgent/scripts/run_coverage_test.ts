(async () => {
  try {
    const mod = await import('../src/tools/dotnetTools.js');
    const tool = (mod as any).getCodeCoverageTool ?? (mod as any).get_code_coverage ?? (mod as any).getCodeCoverageTool;
    if (!tool || !tool.handler) {
      console.error('Cannot find getCodeCoverageTool.handler in module');
      process.exit(2);
    }

    const res = await tool.handler({ projectPath: 'C:\\projects\\Benching1\\Benching1.slnx', threshold: 80 });
    console.log(JSON.stringify(res, null, 2));
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})().catch((e) => { console.error(e); process.exit(1); });
