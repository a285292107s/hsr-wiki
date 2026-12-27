import { readFileSync, readdirSync } from 'node:fs';
import { join, posix, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const LAYERS = ['lib', 'services', 'spine'];
const FRAMEWORK = /^(?:vue(?:-router|-i18n)?|@vue|pinia)(?:\/|$)/;

function runtimeSpecifier(node) {
  if (ts.isImportDeclaration(node)) {
    const clause = node.importClause;
    if (clause?.isTypeOnly) return;
    const bindings = clause?.namedBindings;
    if (!clause?.name && bindings && ts.isNamedImports(bindings) && onlyTypes(bindings)) return;
    return node.moduleSpecifier;
  }
  if (ts.isExportDeclaration(node)) {
    const clause = node.exportClause;
    if (node.isTypeOnly || (clause && ts.isNamedExports(clause) && onlyTypes(clause))) return;
    return node.moduleSpecifier;
  }
  if (ts.isImportEqualsDeclaration(node) && !node.isTypeOnly && ts.isExternalModuleReference(node.moduleReference)) {
    return node.moduleReference.expression;
  }
  if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword
    || (ts.isIdentifier(node.expression) && node.expression.text === 'require'))) {
    return node.arguments[0];
  }
}

function onlyTypes(bindings) {
  return bindings.elements.length > 0 && bindings.elements.every((item) => item.isTypeOnly);
}

function forbidden(file, specifier) {
  if (FRAMEWORK.test(specifier)) return true;
  const layer = file.split('/')[0];
  const target = specifier.startsWith('.')
    ? posix.join(posix.dirname(file), specifier)
    : specifier.replace(/^(?:@|\/?src)\//, '');
  const dependency = target.split('/')[0];
  if (dependency === layer) return false;
  if (dependency === 'app') return true;
  if (layer === 'services') return dependency === 'spine';
  if (layer === 'spine' && /^lib\/constants(?:\.ts)?$/.test(target)) return false;
  return LAYERS.includes(dependency);
}

export function checkImports(file, code) {
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest);
  const errors = [];
  function visit(node) {
    const specifier = runtimeSpecifier(node);
    if (specifier && ts.isStringLiteralLike(specifier) && forbidden(file, specifier.text)) {
      const { line } = source.getLineAndCharacterOfPosition(specifier.getStart(source));
      errors.push(`src/${file}:${line + 1} → ${specifier.text}`);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return errors;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const errors = [];
  for (const layer of LAYERS) {
    for (const name of readdirSync(join(SRC, layer), { recursive: true })) {
      const file = `${layer}/${name.split(sep).join('/')}`;
      if (file.includes('/__tests__/') || /\.(?:d|test)\.ts$/.test(file)) continue;
      if (file.endsWith('.vue')) errors.push(`src/${file} → Vue`);
      else if (/\.[cm]?[jt]sx?$/.test(file)) errors.push(...checkImports(file, readFileSync(join(SRC, file), 'utf8')));
    }
  }
  if (errors.length) {
    console.error('[FAIL] 运行时依赖越层\n' + errors.join('\n'));
    process.exitCode = 1;
  } else {
    console.log('[PASS] lib、services、spine 运行时依赖方向');
  }
}
