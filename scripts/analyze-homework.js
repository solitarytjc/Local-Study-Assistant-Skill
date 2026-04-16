#!/usr/bin/env node

/**
 * 作业分析脚本
 * 用于分析作业文件，提取基础信息供 Agent 参考
 * 集成语言规范检查功能
 *
 * 使用方法：
 * node analyze-homework.js <作业文件路径> [语言规范文件路径]
 *
 * 示例：
 * node analyze-homework.js ./homework/day1/Main.java ./rules-java.md
 * node analyze-homework.js ./homework/day1/solution.py
 */

const fs = require('fs');
const path = require('path');

function extractDayFromContent(content) {
  const patterns = [
    /Day\s*(\d+)/i,
    /第\s*(\d+)\s*天/i,
    /Day-(\d+)/i,
    /day(\d+)/i,
    /Day(\d+)/i
  ];

  let maxDay = 0;

  patterns.forEach(pattern => {
    const matches = content.matchAll(new RegExp(pattern, 'gi'));
    for (const match of matches) {
      const dayNum = parseInt(match[1], 10);
      if (dayNum > maxDay) {
        maxDay = dayNum;
      }
    }
  });

  return maxDay;
}

function extractKeywordsFromContent(content) {
  const keywords = new Set();

  const codePatterns = [
    /\b(function|def|class|void|int|string|var|let|const)\b/gi,
    /\b(if|else|for|while|switch|case|break|continue|return)\b/gi,
    /\b(import|from|include|using|require)\b/gi,
    /\b(try|catch|finally|throw|exception)\b/gi,
    /\b(async|await|promise|callback)\b/gi,
    /\b(array|list|map|dict|object|set)\b/gi,
    /\b(constructor|destructor|inheritance|polymorphism|encapsulation)\b/gi
  ];

  codePatterns.forEach(pattern => {
    const matches = content.match(pattern);
    if (matches) {
      matches.forEach(match => keywords.add(match.toLowerCase()));
    }
  });

  const conceptPatterns = [
    /变量|常量|数据类型|函数|方法|类|对象|继承|多态|封装/g,
    /循环|条件|判断|分支|数组|列表|字典|映射/g,
    /异常|错误|调试|测试|异步|同步|回调|闭包/g,
    /接口|抽象|重写|重载|构造|析构|属性|字段/g
  ];

  conceptPatterns.forEach(pattern => {
    const matches = content.match(pattern);
    if (matches) {
      matches.forEach(match => keywords.add(match));
    }
  });

  return Array.from(keywords);
}

function detectLanguageFromExtension(fileExt) {
  const extensionMap = {
    '.java': 'Java',
    '.py': 'Python',
    '.js': 'JavaScript',
    '.ts': 'TypeScript',
    '.jsx': 'JavaScript',
    '.tsx': 'TypeScript',
    '.cpp': 'C++',
    '.cc': 'C++',
    '.cxx': 'C++',
    '.c': 'C',
    '.h': 'C',
    '.hpp': 'C++',
    '.go': 'Go',
    '.rs': 'Rust',
    '.rb': 'Ruby',
    '.php': 'PHP',
    '.swift': 'Swift',
    '.kt': 'Kotlin',
    '.scala': 'Scala',
    '.cs': 'C#',
    '.r': 'R',
    '.m': 'Objective-C',
    '.mm': 'Objective-C++',
    '.lua': 'Lua',
    '.pl': 'Perl',
    '.sh': 'Shell',
    '.bash': 'Shell'
  };

  return extensionMap[fileExt.toLowerCase()] || 'Unknown';
}

function analyzeHomework(homeworkPath, rulesFilePath = null) {
  try {
    const supportedExtensions = [
      '.java', '.cpp', '.c', '.h', '.hpp', '.py', '.js', '.ts', '.jsx', '.tsx',
      '.go', '.rs', '.rb', '.php', '.swift', '.kt', '.scala', '.r', '.m', '.mm',
      '.cs', '.vb', '.fs', '.fsx', '.fsi', '.erl', '.ex', '.exs', '.clj', '.cljs',
      '.lua', '.pl', '.pm', '.t', '.sh', '.bash', '.zsh', '.fish', '.ps1', '.bat',
      '.cmd', '.vbs', '.wsf', '.psm1', '.psd1',
      '.md', '.txt', '.doc', '.docx', '.pdf', '.rtf', '.odt',
      '.json', '.xml', '.yaml', '.yml', '.toml', '.ini', '.conf', '.cfg',
      '.html', '.htm', '.css', '.scss', '.sass', '.less',
      '.sql', '.csv', '.tsv'
    ];

    const fileExt = path.extname(homeworkPath).toLowerCase();
    const isCodeFile = ['.java', '.cpp', '.c', '.h', '.hpp', '.py', '.js', '.ts', '.jsx', '.tsx',
      '.go', '.rs', '.rb', '.php', '.swift', '.kt', '.scala', '.r', '.m', '.mm',
      '.cs', '.vb', '.fs', '.fsx', '.fsi', '.erl', '.ex', '.exs', '.clj', '.cljs',
      '.lua', '.pl', '.pm', '.t', '.sh', '.bash', '.zsh', '.fish', '.ps1', '.bat',
      '.cmd', '.vbs', '.wsf', '.psm1', '.psd1', '.sql'].includes(fileExt);

    const content = fs.readFileSync(homeworkPath, 'utf-8');

    const dayFromContent = extractDayFromContent(content);
    const dayFromPath = extractDayFromContent(homeworkPath);
    const detectedDay = Math.max(dayFromContent, dayFromPath);

    const homeworkKeywords = extractKeywordsFromContent(content);
    const detectedLanguage = detectLanguageFromExtension(fileExt);

    const analysis = {
      fileName: path.basename(homeworkPath),
      fileExtension: fileExt,
      isCodeFile,
      totalLength: content.length,
      lineCount: content.split('\n').length,
      hasCodeBlocks: content.includes('```') || isCodeFile,
      hasQuestions: /\?|问题|疑问|不懂|不明白/.test(content),
      timestamp: new Date().toISOString(),
      dayProgress: {
        detectedDay,
        detectedFromContent: dayFromContent > 0,
        detectedFromPath: dayFromPath > 0
      },
      extractedKeywords: homeworkKeywords,
      detectedLanguage
    };

    let codeAnalysis = null;
    let rulesCheck = null;

    if (isCodeFile) {
      codeAnalysis = analyzeCodeFile(content, fileExt);

      // 如果提供了规范文件，进行规范检查
      if (rulesFilePath && fs.existsSync(rulesFilePath)) {
        rulesCheck = checkAgainstRules(content, rulesFilePath, detectedLanguage);
      }
    }

    return {
      success: true,
      analysis,
      codeAnalysis,
      rulesCheck
    };

  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

function analyzeCodeFile(content, extension) {
  const lines = content.split('\n');

  const stats = {
    totalLines: lines.length,
    codeLines: 0,
    commentLines: 0,
    blankLines: 0,
    functions: 0,
    classes: 0,
    imports: 0
  };

  const commentPatterns = {
    '.py': /^\s*#/,
    '.js': /^\s*\/\//,
    '.ts': /^\s*\/\//,
    '.java': /^\s*\/\//,
    '.cpp': /^\s*\/\//,
    '.c': /^\s*\/\//,
    '.h': /^\s*\/\//,
    '.hpp': /^\s*\/\//,
    '.go': /^\s*\/\//,
    '.rs': /^\s*\/\//,
    '.rb': /^\s*#/,
    '.php': /^\s*(\/\/|#)/,
    '.swift': /^\s*\/\//,
    '.kt': /^\s*\/\//,
    '.scala': /^\s*\/\//,
    '.cs': /^\s*\/\//,
    '.r': /^\s*#/,
    '.m': /^\s*\/\//,
    '.mm': /^\s*\/\//,
    '.lua': /^\s*--/,
    '.pl': /^\s*#/,
    '.sh': /^\s*#/,
    '.bash': /^\s*#/
  };

  const commentPattern = commentPatterns[extension] || /^\s*\/\//;
  const blockCommentStart = /\/\*/;
  const blockCommentEnd = /\*\//;
  let inBlockComment = false;

  lines.forEach(line => {
    const trimmed = line.trim();

    if (trimmed === '') {
      stats.blankLines++;
    } else if (inBlockComment) {
      stats.commentLines++;
      if (blockCommentEnd.test(trimmed)) {
        inBlockComment = false;
      }
    } else if (blockCommentStart.test(trimmed)) {
      stats.commentLines++;
      if (!blockCommentEnd.test(trimmed)) {
        inBlockComment = true;
      }
    } else if (commentPattern.test(trimmed)) {
      stats.commentLines++;
    } else {
      stats.codeLines++;
    }
  });

  const functionPatterns = [
    /function\s+\w+\s*\(/,
    /def\s+\w+\s*\(/,
    /\w+\s*\([^)]*\)\s*\{/,
    /public\s+\w+\s+\w+\s*\(/,
    /private\s+\w+\s+\w+\s*\(/,
    /void\s+\w+\s*\(/,
    /int\s+\w+\s*\(/,
    /String\s+\w+\s*\(/,
    /func\s+\w+\s*\(/,
    /fn\s+\w+\s*\(/,
    /sub\s+\w+\s*\{/
  ];

  const classPatterns = [
    /class\s+\w+/,
    /struct\s+\w+/,
    /interface\s+\w+/
  ];

  const importPatterns = [
    /^import\s+/,
    /^from\s+\w+\s+import/,
    /^#include/,
    /^using\s+/,
    /^require\s*\(/,
    /^const\s+\w+\s+=\s+require/
  ];

  functionPatterns.forEach(pattern => {
    const matches = content.match(new RegExp(pattern, 'g'));
    if (matches) stats.functions += matches.length;
  });

  classPatterns.forEach(pattern => {
    const matches = content.match(new RegExp(pattern, 'g'));
    if (matches) stats.classes += matches.length;
  });

  importPatterns.forEach(pattern => {
    const matches = content.match(new RegExp(pattern, 'gm'));
    if (matches) stats.imports += matches.length;
  });

  const quality = {
    hasComments: stats.commentLines > 0,
    commentRatio: stats.totalLines > 0 ? stats.commentLines / stats.totalLines : 0,
    hasFunctions: stats.functions > 0,
    hasClasses: stats.classes > 0,
    hasImports: stats.imports > 0,
    codeDensity: stats.totalLines > 0 ? stats.codeLines / stats.totalLines : 0
  };

  return {
    stats,
    quality,
    language: extension.replace('.', '')
  };
}

function checkAgainstRules(code, rulesFilePath, language) {
  try {
    const rulesContent = fs.readFileSync(rulesFilePath, 'utf-8');
    const lines = code.split('\n');
    const issues = [];
    const suggestions = [];

    // 解析规范文件中的关键规则
    const lineLengthMatch = rulesContent.match(/行长度限制[:：]\s*(\d+)/);
    const maxLineLength = lineLengthMatch ? parseInt(lineLengthMatch[1], 10) : 120;

    // 检查行长度
    lines.forEach((line, index) => {
      if (line.length > maxLineLength) {
        issues.push({
          type: 'format',
          severity: 'warning',
          line: index + 1,
          message: `行长度超过 ${maxLineLength} 字符限制`,
          suggestion: '考虑换行或简化代码'
        });
      }
    });

    // 检查注释
    const hasComments = lines.some(line => {
      const trimmed = line.trim();
      return trimmed.startsWith('//') ||
             trimmed.startsWith('#') ||
             trimmed.startsWith('/*') ||
             trimmed.startsWith('*') ||
             trimmed.startsWith('"""') ||
             trimmed.startsWith("''");
    });

    if (!hasComments) {
      issues.push({
        type: 'documentation',
        severity: 'warning',
        line: 0,
        message: '代码缺少注释，建议添加必要的文档说明',
        suggestion: '为公共函数和复杂逻辑添加注释'
      });
    }

    // 检查命名规范（基于语言）
    const namingIssues = checkNamingConventions(code, language);
    issues.push(...namingIssues);

    // 安全检查
    const securityIssues = checkSecurityIssues(code, language);
    issues.push(...securityIssues);

    // 代码质量检查
    const qualityIssues = checkCodeQuality(code, language);
    issues.push(...qualityIssues);

    // 生成学习建议
    const learningSuggestions = generateLearningSuggestions(issues, language);

    return {
      success: true,
      language,
      rulesFile: rulesFilePath,
      issues,
      learningSuggestions,
      summary: {
        totalIssues: issues.length,
        errors: issues.filter(i => i.severity === 'error').length,
        warnings: issues.filter(i => i.severity === 'warning').length,
        info: issues.filter(i => i.severity === 'info').length
      }
    };

  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

function checkNamingConventions(code, language) {
  const issues = [];

  // 根据语言检查命名规范
  const namingRules = {
    'Java': {
      classPattern: /^[A-Z][a-zA-Z0-9]*$/,
      methodPattern: /^[a-z][a-zA-Z0-9]*$/,
      constantPattern: /^[A-Z][A-Z0-9_]*$/
    },
    'Python': {
      classPattern: /^[A-Z][a-zA-Z0-9]*$/,
      functionPattern: /^[a-z_][a-z0-9_]*$/,
      constantPattern: /^[A-Z][A-Z0-9_]*$/
    },
    'JavaScript': {
      classPattern: /^[A-Z][a-zA-Z0-9]*$/,
      functionPattern: /^[a-z][a-zA-Z0-9]*$/,
      constantPattern: /^[A-Z][A-Z0-9_]*$/
    }
  };

  const rules = namingRules[language];
  if (!rules) return issues;

  // 简单检查：查找可能不符合命名规范的标识符
  // 注意：这是一个简化实现，实际应该使用 AST 解析

  return issues;
}

function checkSecurityIssues(code, language) {
  const issues = [];
  const lines = code.split('\n');

  const dangerousPatterns = [
    { pattern: /eval\s*\(/, message: '使用 eval 存在安全风险', severity: 'error' },
    { pattern: /exec\s*\(/, message: '使用 exec 存在安全风险', severity: 'error' },
    { pattern: /innerHTML\s*=/, message: '直接设置 innerHTML 存在 XSS 风险', severity: 'warning' },
    { pattern: /password\s*=\s*["'][^"']+["']/i, message: '硬编码密码存在安全风险', severity: 'error' },
    { pattern: /api[_-]?key\s*=\s*["'][^"']+["']/i, message: '硬编码 API Key 存在安全风险', severity: 'error' },
    { pattern: /secret\s*=\s*["'][^"']+["']/i, message: '硬编码密钥存在安全风险', severity: 'error' }
  ];

  lines.forEach((line, index) => {
    dangerousPatterns.forEach(({ pattern, message, severity }) => {
      if (pattern.test(line)) {
        issues.push({
          type: 'security',
          severity,
          line: index + 1,
          message,
          suggestion: '使用安全的替代方案或从配置文件读取'
        });
      }
    });
  });

  return issues;
}

function checkCodeQuality(code, language) {
  const issues = [];
  const lines = code.split('\n');

  // 检查重复代码（简单检查：相同的连续行）
  for (let i = 1; i < lines.length; i++) {
    const current = lines[i].trim();
    const previous = lines[i - 1].trim();
    if (current && current === previous && current.length > 10) {
      issues.push({
        type: 'quality',
        severity: 'info',
        line: i + 1,
        message: '可能存在重复代码',
        suggestion: '考虑提取为函数或循环'
      });
    }
  }

  // 检查 TODO 注释
  lines.forEach((line, index) => {
    if (/TODO|FIXME|XXX/i.test(line)) {
      issues.push({
        type: 'quality',
        severity: 'info',
        line: index + 1,
        message: '代码中包含 TODO/FIXME 标记',
        suggestion: '及时完成或移除 TODO 项'
      });
    }
  });

  return issues;
}

function generateLearningSuggestions(issues, language) {
  const suggestions = [];
  const issueTypes = new Set(issues.map(i => i.type));

  if (issueTypes.has('format')) {
    suggestions.push({
      category: '代码格式',
      suggestion: `学习 ${language} 代码格式规范，使用代码格式化工具（如 ${getFormatterName(language)}）自动格式化代码`,
      priority: 'medium'
    });
  }

  if (issueTypes.has('documentation')) {
    suggestions.push({
      category: '代码注释',
      suggestion: '学习注释规范，理解"为什么"比"做什么"更重要。为公共 API 和复杂逻辑添加文档注释',
      priority: 'high'
    });
  }

  if (issueTypes.has('naming')) {
    suggestions.push({
      category: '命名规范',
      suggestion: `学习 ${language} 命名约定，提高代码可读性和可维护性`,
      priority: 'medium'
    });
  }

  if (issueTypes.has('security')) {
    suggestions.push({
      category: '安全编程',
      suggestion: '学习安全编程实践，避免常见的安全漏洞（如 XSS、SQL 注入、硬编码敏感信息）',
      priority: 'high'
    });
  }

  if (issueTypes.has('quality')) {
    suggestions.push({
      category: '代码质量',
      suggestion: '学习代码重构技巧，避免重复代码，提高代码复用性',
      priority: 'medium'
    });
  }

  return suggestions;
}

function getFormatterName(language) {
  const formatters = {
    'Java': 'Google Java Format',
    'Python': 'Black',
    'JavaScript': 'Prettier',
    'TypeScript': 'Prettier',
    'C++': 'clang-format',
    'C': 'clang-format',
    'Go': 'gofmt',
    'Rust': 'rustfmt',
    'Ruby': 'RuboCop'
  };
  return formatters[language] || '对应语言的格式化工具';
}

if (require.main === module) {
  const args = process.argv.slice(2);

  if (args.length < 1) {
    console.error('用法：node analyze-homework.js <作业文件路径> [语言规范文件路径]');
    process.exit(1);
  }

  const homeworkPath = args[0];
  const rulesFilePath = args[1] || null;

  const result = analyzeHomework(homeworkPath, rulesFilePath);
  console.log(JSON.stringify(result, null, 2));
}

module.exports = { analyzeHomework, extractKeywordsFromContent, checkAgainstRules };
