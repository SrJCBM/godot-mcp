import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/sdk/client/stdio.js';

async function projectInfo(config) {
  assert.ok(process.env.GODOT_PATH, 'Set GODOT_PATH to a Godot executable');
  const project = await mkdtemp(join(tmpdir(), 'godot-mcp-project-info-'));
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('../build/index.js', import.meta.url))],
    env: { ...getDefaultEnvironment(), GODOT_PATH: process.env.GODOT_PATH, DEBUG: 'false' },
    stderr: 'ignore',
  });
  const client = new Client({ name: 'project-info-regression', version: '1.0.0' }, { capabilities: {} });
  try {
    await writeFile(join(project, 'project.godot'), config, 'utf8');
    await client.connect(transport);
    const result = await client.callTool({ name: 'get_project_info', arguments: { projectPath: project } });
    assert.notEqual(result.isError, true);
    return { info: JSON.parse(result.content.find(item => item.type === 'text').text), folder: basename(project) };
  } finally {
    await client.close();
    await unlink(join(project, 'project.godot'));
    await rmdir(project);
  }
}

const skipGodot = !process.env.GODOT_PATH ? 'Set GODOT_PATH to a Godot executable' : false;

test('get_project_info returns the configured Unicode project name', { skip: skipGodot }, async () => {
  const { info } = await projectInfo('config_version=5\n[application]\nconfig/name="La Última Mesa"\n');
  assert.equal(info.name, 'La Última Mesa');
});

test('get_project_info falls back to the folder when no name is configured', { skip: skipGodot }, async () => {
  const { info, folder } = await projectInfo('config_version=5\n[application]\n');
  assert.equal(info.name, folder);
});
