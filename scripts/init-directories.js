#!/usr/bin/env node

/**
 * 目录初始化脚本
 * 创建默认的笔记目录和作业目录
 * 
 * 使用方法：
 * node init-directories.js [基础路径]
 * 
 * 示例：
 * node init-directories.js ./my-project
 */

const fs = require('fs');
const path = require('path');

function initDirectories(basePath = '.') {
  try {
    const noteDir = path.join(basePath, 'note');
    const homeworkDir = path.join(basePath, 'homework');
    
    const results = {
      success: true,
      created: [],
      existing: [],
      errors: [],
      paths: {
        note: noteDir,
        homework: homeworkDir
      }
    };

    // 创建笔记目录
    if (!fs.existsSync(noteDir)) {
      fs.mkdirSync(noteDir, { recursive: true });
      results.created.push(noteDir);
    } else {
      results.existing.push(noteDir);
    }

    // 创建作业目录
    if (!fs.existsSync(homeworkDir)) {
      fs.mkdirSync(homeworkDir, { recursive: true });
      results.created.push(homeworkDir);
    } else {
      results.existing.push(homeworkDir);
    }

    // 创建示例 README 文件
    const noteReadme = path.join(noteDir, 'README.md');
    if (!fs.existsSync(noteReadme)) {
      const noteContent = `# 笔记目录

此目录用于存放学习笔记和教材内容。

建议按章节或主题组织文件，例如：
- chapter1.md
- chapter2.md
- topic-a.md
- topic-b.md
`;
      fs.writeFileSync(noteReadme, noteContent, 'utf-8');
    }

    const homeworkReadme = path.join(homeworkDir, 'README.md');
    if (!fs.existsSync(homeworkReadme)) {
      const homeworkContent = `# 作业目录

此目录用于存放作业和练习。

## 组织方式

### 方式一：按 Day 分文件夹
\`\`\`
day1/
  └── homework.md
day2/
  └── homework.md
...\`\`\`

### 方式二：平铺文件
\`\`\`
homework-day1.md
homework-day2.md
...\`\`\`

系统会自动检测你的学习进度。

## 重要说明

作业与笔记的对应关系**不是固定的**，由 Agent 根据作业内容分析确定。
`;
      fs.writeFileSync(homeworkReadme, homeworkContent, 'utf-8');
    }

    return results;

  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

// 主执行逻辑
if (require.main === module) {
  const args = process.argv.slice(2);
  const basePath = args[0] || '.';
  
  const result = initDirectories(basePath);
  console.log(JSON.stringify(result, null, 2));
}

module.exports = { initDirectories };
