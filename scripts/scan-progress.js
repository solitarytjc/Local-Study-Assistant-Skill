#!/usr/bin/env node

/**
 * 学习进度扫描脚本
 * 扫描作业目录，返回检测到的文件和文件夹列表
 * 支持 Day 文件夹模式和平铺文件模式
 * 不推断学习进度，仅返回原始数据供 Agent 分析
 *
 * 使用方法：
 * node scan-progress.js <作业目录路径>
 *
 * 示例：
 * node scan-progress.js ./homework
 */

const fs = require('fs');
const path = require('path');

function scanProgress(homeworkDir) {
  try {
    if (!fs.existsSync(homeworkDir)) {
      return {
        success: false,
        error: `作业目录不存在: ${homeworkDir}`
      };
    }

    const stats = fs.statSync(homeworkDir);
    if (!stats.isDirectory()) {
      return {
        success: false,
        error: `路径不是目录: ${homeworkDir}`
      };
    }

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

    function isSupportedFile(fileName) {
      const ext = path.extname(fileName).toLowerCase();
      return supportedExtensions.includes(ext);
    }

    const entries = fs.readdirSync(homeworkDir, { withFileTypes: true });

    const dayFolders = entries
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name)
      .filter(name => /^day\d+$/i.test(name));

    let homeworkProgress = {
      mode: 'empty',
      totalDays: 0,
      dayFolders: [],
      homeworkFiles: []
    };

    if (dayFolders.length > 0) {
      homeworkProgress = {
        mode: 'day-folder',
        totalDays: dayFolders.length,
        dayFolders: dayFolders.sort(),
        homeworkDir
      };
    } else {
      const homeworkFiles = entries
        .filter(entry => entry.isFile() && !entry.name.startsWith('.') && isSupportedFile(entry.name))
        .map(entry => {
          const filePath = path.join(homeworkDir, entry.name);
          const fileStat = fs.statSync(filePath);
          return {
            name: entry.name,
            path: filePath,
            size: fileStat.size,
            modified: fileStat.mtime,
            created: fileStat.birthtime,
            extension: path.extname(entry.name).toLowerCase()
          };
        })
        .sort((a, b) => b.modified - a.modified);

      homeworkProgress = {
        mode: homeworkFiles.length > 0 ? 'flat-file' : 'empty',
        totalFiles: homeworkFiles.length,
        homeworkFiles: homeworkFiles.slice(0, 10),
        latestFile: homeworkFiles[0] || null,
        homeworkDir
      };
    }

    return {
      success: true,
      ...homeworkProgress,
      timestamp: new Date().toISOString()
    };

  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

if (require.main === module) {
  const args = process.argv.slice(2);

  if (args.length < 1) {
    console.error('用法：node scan-progress.js <作业目录路径>');
    process.exit(1);
  }

  const homeworkDir = args[0];
  const result = scanProgress(homeworkDir);
  console.log(JSON.stringify(result, null, 2));
}

module.exports = { scanProgress };
