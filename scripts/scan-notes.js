#!/usr/bin/env node

/**
 * 笔记扫描脚本
 * 扫描笔记目录，建立笔记顺序列表
 * 
 * 使用方法：
 * node scan-notes.js <笔记目录路径>
 * 
 * 示例：
 * node scan-notes.js ./note
 */

const fs = require('fs');
const path = require('path');

function scanNotes(noteDir) {
  try {
    if (!fs.existsSync(noteDir)) {
      return {
        success: false,
        error: `笔记目录不存在: ${noteDir}`
      };
    }

    const stats = fs.statSync(noteDir);
    if (!stats.isDirectory()) {
      return {
        success: false,
        error: `路径不是目录: ${noteDir}`
      };
    }

    // 支持的笔记文件扩展名
    const supportedExtensions = [
      '.md', '.txt', '.doc', '.docx', '.pdf',
      '.html', '.htm'
    ];

    // 读取目录内容
    const entries = fs.readdirSync(noteDir, { withFileTypes: true });

    // 过滤出支持的笔记文件
    const noteFiles = entries
      .filter(entry => entry.isFile() && !entry.name.startsWith('.'))
      .filter(entry => {
        const ext = path.extname(entry.name).toLowerCase();
        return supportedExtensions.includes(ext);
      })
      .map(entry => {
        const filePath = path.join(noteDir, entry.name);
        const fileStat = fs.statSync(filePath);
        return {
          name: entry.name,
          path: filePath,
          size: fileStat.size,
          modified: fileStat.mtime,
          created: fileStat.birthtime,
          extension: path.extname(entry.name).toLowerCase()
        };
      });

    if (noteFiles.length === 0) {
      return {
        success: true,
        mode: 'empty',
        noteOrder: [],
        totalNotes: 0,
        noteDir,
        timestamp: new Date().toISOString(),
        message: '笔记目录为空或未找到支持的笔记文件'
      };
    }

    // 智能排序函数
    function smartSort(files) {
      return files.sort((a, b) => {
        const nameA = a.name;
        const nameB = b.name;

        // 尝试提取数字进行排序
        const numA = extractNumber(nameA);
        const numB = extractNumber(nameB);

        if (numA !== null && numB !== null) {
          // 如果都有数字，按数字排序
          if (numA !== numB) {
            return numA - numB;
          }
        }

        // 否则按字母顺序排序
        return nameA.localeCompare(nameB, 'zh-CN');
      });
    }

    function extractNumber(filename) {
      // 匹配各种数字格式：chapter1, 01-intro, day-5, 第3章 等
      const patterns = [
        /(\d+)/,                          // 纯数字或包含数字
        /chapter\s*(\d+)/i,               // chapter 1
        /第\s*(\d+)\s*[章课节]/i,          // 第1章, 第2课
        /day\s*(\d+)/i,                  // day 1
        /week\s*(\d+)/i,                 // week 1
        /lesson\s*(\d+)/i,               // lesson 1
        /part\s*(\d+)/i,                // part 1
        /section\s*(\d+)/i               // section 1
      ];

      for (const pattern of patterns) {
        const match = filename.match(pattern);
        if (match) {
          return parseInt(match[1], 10);
        }
      }
      return null;
    }

    // 排序笔记文件
    const sortedFiles = smartSort(noteFiles);
    const noteOrder = sortedFiles.map(file => file.name);

    // 生成笔记信息对象
    const notesInfo = {};
    sortedFiles.forEach((file, index) => {
      notesInfo[file.name] = {
        index: index,
        path: file.path,
        size: file.size,
        modified: file.modified,
        extension: file.extension
      };
    });

    return {
      success: true,
      mode: 'sorted',
      noteOrder: noteOrder,
      totalNotes: noteOrder.length,
      notesInfo: notesInfo,
      noteDir,
      timestamp: new Date().toISOString(),
      sortMethod: 'smart-numeric'
    };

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

  if (args.length < 1) {
    console.error('用法：node scan-notes.js <笔记目录路径>');
    process.exit(1);
  }

  const noteDir = args[0];
  const result = scanNotes(noteDir);
  console.log(JSON.stringify(result, null, 2));
}

module.exports = { scanNotes };
