#!/usr/bin/env node

/**
 * 文件工具脚本
 * 提供基础文件操作功能
 *
 * 使用方法：
 * node file-utils.js <命令> [参数...]
 *
 * 命令：
 *   scan <目录> [扩展名]     - 扫描目录中的文件
 *   read <文件路径>          - 读取文件内容
 *   write <文件路径> <内容>  - 写入文件
 *   exists <文件路径>        - 检查文件是否存在
 */

const fs = require('fs');
const path = require('path');

function scanDirectory(dirPath, extension = null) {
  try {
    if (!fs.existsSync(dirPath)) {
      return {
        success: false,
        error: `目录不存在: ${dirPath}`
      };
    }

    const files = fs.readdirSync(dirPath, { recursive: true });
    const result = files
      .filter(f => {
        const fullPath = path.join(dirPath, f);
        const stat = fs.statSync(fullPath);
        return stat.isFile();
      })
      .map(f => ({
        name: path.basename(f),
        path: f,
        fullPath: path.join(dirPath, f),
        extension: path.extname(f)
      }));

    if (extension) {
      const ext = extension.startsWith('.') ? extension : `.${extension}`;
      return {
        success: true,
        files: result.filter(f => f.extension === ext)
      };
    }

    return {
      success: true,
      files: result
    };

  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

function readFile(filePath) {
  try {
    if (!fs.existsSync(filePath)) {
      return {
        success: false,
        error: `文件不存在: ${filePath}`
      };
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    return {
      success: true,
      content,
      fileName: path.basename(filePath)
    };

  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

function writeFile(filePath, content) {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(filePath, content, 'utf-8');
    return {
      success: true,
      filePath
    };

  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

function fileExists(filePath) {
  return {
    success: true,
    exists: fs.existsSync(filePath)
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command) {
    console.error('用法：node file-utils.js <命令> [参数...]');
    console.error('命令：scan, read, write, exists');
    process.exit(1);
  }

  let result;

  switch (command) {
    case 'scan':
      if (args.length < 2) {
        console.error('用法：node file-utils.js scan <目录> [扩展名]');
        process.exit(1);
      }
      result = scanDirectory(args[1], args[2]);
      break;

    case 'read':
      if (args.length < 2) {
        console.error('用法：node file-utils.js read <文件路径>');
        process.exit(1);
      }
      result = readFile(args[1]);
      break;

    case 'write':
      if (args.length < 3) {
        console.error('用法：node file-utils.js write <文件路径> <内容>');
        process.exit(1);
      }
      result = writeFile(args[1], args[2]);
      break;

    case 'exists':
      if (args.length < 2) {
        console.error('用法：node file-utils.js exists <文件路径>');
        process.exit(1);
      }
      result = fileExists(args[1]);
      break;

    default:
      console.error(`未知命令: ${command}`);
      process.exit(1);
  }

  console.log(JSON.stringify(result, null, 2));
}

module.exports = { scanDirectory, readFile, writeFile, fileExists };
