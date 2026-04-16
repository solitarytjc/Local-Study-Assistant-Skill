#!/usr/bin/env node

/**
 * 学习进度更新脚本
 * 根据学习诊断结果更新进度记录
 * 支持细粒度知识点位置追踪
 *
 * 使用方法：
 * node update-teaching-strategy.js <进度记录路径> <诊断数据JSON>
 *
 * 示例：
 * node update-teaching-strategy.js ./teaching-progress.md '{"diagnosis": {...}, "weakPoints": [...]}'
 */

const fs = require('fs');
const path = require('path');

function updateProgress(progressPath, diagnosisData) {
  try {
    let existingData = getDefaultProgressData();

    if (fs.existsSync(progressPath)) {
      const content = fs.readFileSync(progressPath, 'utf-8');
      existingData = parseMarkdownProgress(content);
    }

    const diagnosis = diagnosisData.diagnosis || {};

    // 更新知识点掌握图谱
    const updatedKnowledgeMap = updateKnowledgeMap(
      existingData.knowledgeMap || {},
      diagnosis.knowledgePoints || [],
      diagnosis.scores || {}
    );

    // 更新细粒度知识点图谱
    const updatedFineGrainedMap = updateFineGrainedMap(
      existingData.fineGrainedMap || {},
      diagnosis.fineGrainedKnowledge || {}
    );

    // 更新薄弱点记录
    const updatedWeakPoints = updateWeakPoints(
      existingData.weakPoints || [],
      diagnosis.newWeakPoints || [],
      diagnosis.resolvedWeakPoints || []
    );

    // 更新知识盲区
    const updatedKnowledgeGaps = updateKnowledgeGaps(
      existingData.knowledgeGaps || [],
      diagnosis.newKnowledgeGaps || []
    );

    // 更新当前知识点位置
    let currentKnowledgePoint = existingData.currentKnowledgePoint || null;
    if (diagnosisData.currentKnowledgePoint) {
      currentKnowledgePoint = diagnosisData.currentKnowledgePoint;
    }

    // 提取进度信息
    const currentNoteIndex = diagnosisData.currentNoteIndex !== undefined
      ? diagnosisData.currentNoteIndex
      : (existingData.currentNoteIndex !== undefined ? existingData.currentNoteIndex : -1);

    // 更新已完成笔记
    const completedNotes = { ...existingData.completedNotes };
    if (diagnosisData.completedNote) {
      completedNotes[diagnosisData.completedNote] = {
        completedAt: new Date().toISOString(),
        masteryLevel: diagnosis.overallScore || 5,
        homeworkCompleted: diagnosisData.homeworkCompleted || false
      };
    }

    // 更新已完成作业
    const completedHomework = { ...existingData.completedHomework };
    if (diagnosisData.completedHomeworkDay) {
      completedHomework[diagnosisData.completedHomeworkDay] = {
        completedAt: new Date().toISOString(),
        note: diagnosisData.completedHomeworkNote || '未指定',
        files: diagnosisData.homeworkFiles || []
      };
    }

    // 更新学习诊断历史
    const diagnosisHistory = existingData.diagnosisHistory || [];
    if (diagnosisData.diagnosisSession) {
      diagnosisHistory.unshift({
        sessionId: diagnosisHistory.length + 1,
        date: new Date().toISOString(),
        ...diagnosisData.diagnosisSession
      });
      if (diagnosisHistory.length > 20) {
        diagnosisHistory.pop();
      }
    }

    // 更新知识点询问记录
    const updatedQuestionRecords = updateQuestionRecords(
      existingData.questionRecords || [],
      diagnosisData.newQuestions || []
    );

    // 更新语言规范配置
    const languageConfig = diagnosisData.languageConfig || existingData.languageConfig || {};

    // 构建新的进度数据
    const newProgressData = {
      userInfo: existingData.userInfo || diagnosisData.userInfo || {},
      directories: existingData.directories || diagnosisData.directories || {},
      noteOrder: existingData.noteOrder || diagnosisData.noteOrder || [],
      currentNoteIndex,
      currentKnowledgePoint,
      completedNotes,
      completedHomework,
      knowledgeMap: updatedKnowledgeMap,
      fineGrainedMap: updatedFineGrainedMap,
      weakPoints: updatedWeakPoints,
      knowledgeGaps: updatedKnowledgeGaps,
      diagnosisHistory,
      questionRecords: updatedQuestionRecords,
      languageConfig,
      strategy: diagnosisData.strategy || existingData.strategy || getDefaultStrategy()
    };

    const markdownContent = generateMarkdownProgress(newProgressData);
    fs.writeFileSync(progressPath, markdownContent, 'utf-8');

    return {
      success: true,
      message: '学习进度已更新',
      updates: {
        weakPointsCount: updatedWeakPoints.length,
        knowledgeGapsCount: updatedKnowledgeGaps.length,
        knowledgeCount: Object.keys(updatedKnowledgeMap).length,
        currentNoteIndex,
        currentKnowledgePoint
      }
    };

  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

function getDefaultProgressData() {
  return {
    userInfo: {},
    directories: {},
    noteOrder: [],
    currentNoteIndex: -1,
    currentKnowledgePoint: null,
    completedNotes: {},
    completedHomework: {},
    knowledgeMap: {},
    fineGrainedMap: {},
    weakPoints: [],
    knowledgeGaps: [],
    diagnosisHistory: [],
    questionRecords: [],
    languageConfig: {},
    strategy: getDefaultStrategy()
  };
}

function getDefaultStrategy() {
  return {
    diagnosisFrequency: '每次作业后',
    focusAreas: '薄弱点和知识盲区',
    assistanceMethod: '提问引导而非直接教学',
    improvementTracking: '记录薄弱点解决情况'
  };
}

function updateKnowledgeMap(currentMap, points, scores) {
  const newMap = { ...currentMap };

  Object.entries(scores).forEach(([point, score]) => {
    newMap[point] = Math.min(10, Math.max(0, score));
  });

  points.forEach(point => {
    if (!(point in newMap)) {
      newMap[point] = 0;
    }
  });

  return newMap;
}

function updateFineGrainedMap(currentMap, newMap) {
  return { ...currentMap, ...newMap };
}

function updateWeakPoints(currentWeakPoints, newWeakPoints, resolvedWeakPoints) {
  let updated = [...currentWeakPoints];

  // 添加新薄弱点
  newWeakPoints.forEach(newPoint => {
    const exists = updated.some(p => p.name === newPoint.name);
    if (!exists) {
      updated.push({
        ...newPoint,
        discoveredAt: new Date().toISOString(),
        status: 'open'
      });
    }
  });

  // 标记已解决的薄弱点
  updated = updated.map(point => {
    if (resolvedWeakPoints.includes(point.name)) {
      return {
        ...point,
        status: 'resolved',
        resolvedAt: new Date().toISOString()
      };
    }
    return point;
  });

  return updated;
}

function updateKnowledgeGaps(currentGaps, newGaps) {
  let updated = [...currentGaps];

  newGaps.forEach(newGap => {
    const exists = updated.some(g => g.name === newGap.name);
    if (!exists) {
      updated.push({
        ...newGap,
        discoveredAt: new Date().toISOString()
      });
    }
  });

  return updated;
}

function updateQuestionRecords(currentRecords, newQuestions) {
  let updated = [...currentRecords];

  newQuestions.forEach(question => {
    const existing = updated.find(r => r.knowledgePoint === question.knowledgePoint);
    if (existing) {
      existing.count += 1;
      existing.lastAskedAt = new Date().toISOString();
      if (existing.count >= 3) {
        existing.status = '薄弱点';
      } else if (existing.count >= 2) {
        existing.status = '观察中';
      }
    } else {
      updated.push({
        knowledgePoint: question.knowledgePoint,
        count: 1,
        lastAskedAt: new Date().toISOString(),
        status: '正常'
      });
    }
  });

  return updated;
}

function parseMarkdownProgress(content) {
  const data = getDefaultProgressData();

  const userInfoMatch = content.match(/## 用户基本信息([\s\S]*?)(?=##|$)/);
  if (userInfoMatch) {
    const userText = userInfoMatch[1];
    const idMatch = userText.match(/用户标识.*?：\s*(.+)/);
    if (idMatch) data.userInfo.id = idMatch[1].trim();
    const backgroundMatch = userText.match(/学习背景.*?：\s*(.+)/);
    if (backgroundMatch) data.userInfo.background = backgroundMatch[1].trim();
    const goalMatch = userText.match(/学习目标.*?：\s*(.+)/);
    if (goalMatch) data.userInfo.goal = goalMatch[1].trim();
    const preferenceMatch = userText.match(/学习偏好.*?：\s*(.+)/);
    if (preferenceMatch) data.userInfo.preference = preferenceMatch[1].trim();
  }

  const dirMatch = content.match(/## 目录配置([\s\S]*?)(?=##|$)/);
  if (dirMatch) {
    const dirText = dirMatch[1];
    const noteMatch = dirText.match(/笔记目录.*?：\s*(.+)/);
    if (noteMatch) data.directories.noteDir = noteMatch[1].trim();
    const homeworkMatch = dirText.match(/作业目录.*?：\s*(.+)/);
    if (homeworkMatch) data.directories.homeworkDir = homeworkMatch[1].trim();
  }

  const dayMatch = content.match(/当前完成.*Day\s*(\d+)/i);
  if (dayMatch) {
    data.currentNoteIndex = parseInt(dayMatch[1], 10) - 1;
  }

  // 解析当前知识点位置
  const currentKpMatch = content.match(/当前知识点位置.*?：\s*(.+)/);
  if (currentKpMatch) {
    data.currentKnowledgePoint = currentKpMatch[1].trim();
  }

  const noteOrderMatch = content.match(/## 笔记顺序([\s\S]*?)(?=##|$)/);
  if (noteOrderMatch) {
    const lines = noteOrderMatch[1].split('\n');
    lines.forEach(line => {
      const match = line.match(/\|\s*\d+\s*\|\s*(.+?)\s*\|/);
      if (match && !match[1].includes('笔记文件')) {
        data.noteOrder.push(match[1].trim());
      }
    });
  }

  const completedNotesMatch = content.match(/## 已完成笔记([\s\S]*?)(?=##|$)/);
  if (completedNotesMatch) {
    const lines = completedNotesMatch[1].split('\n');
    lines.forEach(line => {
      const match = line.match(/\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(\d+)\s*\|\s*(.+?)\s*\|/);
      if (match && !match[1].includes('笔记文件')) {
        data.completedNotes[match[1].trim()] = {
          completedAt: match[2].trim(),
          masteryLevel: parseInt(match[3], 10),
          homeworkCompleted: match[4].trim() === '是'
        };
      }
    });
  }

  const completedHomeworkMatch = content.match(/## 已完成作业([\s\S]*?)(?=##|$)/);
  if (completedHomeworkMatch) {
    const lines = completedHomeworkMatch[1].split('\n');
    lines.forEach(line => {
      const match = line.match(/\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|/);
      if (match && !match[1].includes('作业')) {
        data.completedHomework[match[1].trim()] = {
          completedAt: match[2].trim(),
          note: match[3].trim(),
          files: match[4].trim().split(',').map(f => f.trim())
        };
      }
    });
  }

  const knowledgeMatch = content.match(/## 知识点掌握图谱([\s\S]*?)(?=##|$)/);
  if (knowledgeMatch) {
    const lines = knowledgeMatch[1].split('\n');
    lines.forEach(line => {
      const match = line.match(/\|\s*(.+?)\s*\|\s*(\d+\.?\d*)\s*\|/);
      if (match && !match[1].includes('知识点')) {
        data.knowledgeMap[match[1].trim()] = parseFloat(match[2]);
      }
    });
  }

  // 解析细粒度知识图谱
  const fineGrainedMatch = content.match(/## 细粒度知识图谱([\s\S]*?)(?=##|$)/);
  if (fineGrainedMatch) {
    // 解析细粒度知识图谱内容
    const lines = fineGrainedMatch[1].split('\n');
    let currentNote = null;
    lines.forEach(line => {
      const noteMatch = line.match(/-\s*\*\*(.+?)\*\*\s*\((.+?)\)/);
      if (noteMatch) {
        currentNote = noteMatch[1].trim();
        data.fineGrainedMap[currentNote] = {
          title: noteMatch[2].trim(),
          sections: []
        };
      }
    });
  }

  const weakPointsMatch = content.match(/## 薄弱环节详细记录([\s\S]*?)(?=## 知识盲区|$)/);
  if (weakPointsMatch) {
    const sections = weakPointsMatch[1].split(/### (高优先级|中优先级|低优先级|已解决)/);
    sections.forEach((section, index) => {
      if (index % 2 === 1) {
        const priority = sections[index];
        const content = sections[index + 1] || '';
        const matches = content.matchAll(/- \[([ x])\]\s*(.+?)\s*-\s*掌握程度.*?\((\d+)\/10\)([\s\S]*?)(?=- \[[ x]\]|###|##|$)/g);
        for (const match of matches) {
          data.weakPoints.push({
            name: match[2].trim(),
            priority: priority === '已解决' ? 'resolved' : priority === '高优先级' ? 'high' : priority === '中优先级' ? 'medium' : 'low',
            masteryLevel: parseInt(match[3], 10),
            status: match[1] === 'x' ? 'resolved' : 'open',
            details: match[4].trim()
          });
        }
      }
    });
  }

  const gapsMatch = content.match(/## 知识盲区([\s\S]*?)(?=##|$)/);
  if (gapsMatch) {
    const lines = gapsMatch[1].split('\n');
    lines.forEach(line => {
      const match = line.match(/- \[\s*\]\s*(.+?)\s*-/);
      if (match && !match[1].includes('笔记')) {
        data.knowledgeGaps.push({
          name: match[1].trim()
        });
      }
    });
  }

  // 解析知识点询问记录
  const questionMatch = content.match(/## 知识点询问记录([\s\S]*?)(?=##|$)/);
  if (questionMatch) {
    const lines = questionMatch[1].split('\n');
    lines.forEach(line => {
      const match = line.match(/\|\s*(.+?)\s*\|\s*(\d+)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|/);
      if (match && !match[1].includes('知识点')) {
        data.questionRecords.push({
          knowledgePoint: match[1].trim(),
          count: parseInt(match[2], 10),
          lastAskedAt: match[3].trim(),
          status: match[4].trim()
        });
      }
    });
  }

  // 解析语言规范配置
  const langConfigMatch = content.match(/## 语言规范配置([\s\S]*?)(?=##|$)/);
  if (langConfigMatch) {
    const langText = langConfigMatch[1];
    const mainLangMatch = langText.match(/主要语言.*?：\s*(.+)/);
    if (mainLangMatch) data.languageConfig.mainLanguage = mainLangMatch[1].trim();
    const versionMatch = langText.match(/语言版本.*?：\s*(.+)/);
    if (versionMatch) data.languageConfig.version = versionMatch[1].trim();
    const rulesFileMatch = langText.match(/规范文件.*?：\s*(.+)/);
    if (rulesFileMatch) data.languageConfig.rulesFile = rulesFileMatch[1].trim();
  }

  return data;
}

function generateMarkdownProgress(data) {
  const timestamp = new Date().toISOString().split('T')[0];
  const currentDay = data.currentNoteIndex + 1;

  let content = `# 学习进度记录

## 用户基本信息
- **用户标识**：${data.userInfo.id || '未设置'}
- **学习背景**：${data.userInfo.background || '未设置'}
- **学习目标**：${data.userInfo.goal || '未设置'}
- **学习偏好**：${data.userInfo.preference || '未设置'}

## 目录配置
- **笔记目录**：${data.directories.noteDir || './note'}
- **作业目录**：${data.directories.homeworkDir || './homework'}

## 学习进度
- **当前笔记索引**：${data.currentNoteIndex}
- **当前知识点位置**：${data.currentKnowledgePoint || '未设置'}
- **已完成笔记数**：${currentDay}
- **最后更新**：${timestamp}

## 笔记顺序
| 序号 | 笔记文件 | 状态 |
|------|----------|------|
`;

  data.noteOrder.forEach((note, index) => {
    const status = index < currentDay ? '已完成' : index === data.currentNoteIndex ? '当前' : '未开始';
    content += `| ${index + 1} | ${note} | ${status} |\n`;
  });

  content += `
## 已完成笔记
| 笔记文件 | 完成时间 | 掌握程度 | 作业完成 |
|----------|----------|----------|----------|
`;

  Object.entries(data.completedNotes).forEach(([note, info]) => {
    const date = info.completedAt ? info.completedAt.split('T')[0] : timestamp;
    const homeworkDone = info.homeworkCompleted ? '是' : '否';
    content += `| ${note} | ${date} | ${info.masteryLevel}/10 | ${homeworkDone} |\n`;
  });

  content += `
## 已完成作业
| 作业 | 完成时间 | 对应笔记 | 文件列表 |
|------|----------|----------|----------|
`;

  Object.entries(data.completedHomework).forEach(([day, info]) => {
    const date = info.completedAt ? info.completedAt.split('T')[0] : timestamp;
    const files = info.files ? info.files.join(', ') : '';
    content += `| ${day} | ${date} | ${info.note || '未指定'} | ${files} |\n`;
  });

  content += `
## 细粒度知识图谱

### 知识层级结构
`;

  // 生成细粒度知识图谱
  Object.entries(data.fineGrainedMap).forEach(([noteFile, noteData]) => {
    content += `\n**${noteFile}** (${noteData.title || '未命名'})\n`;
    if (noteData.sections) {
      noteData.sections.forEach(section => {
        content += `- **${section.title}**\n`;
        if (section.subsections) {
          section.subsections.forEach(sub => {
            content += `  - ${sub.title}\n`;
            if (sub.knowledgePoints) {
              sub.knowledgePoints.forEach(kp => {
                content += `    - ${kp.title}\n`;
              });
            }
          });
        }
      });
    }
  });

  content += `
### 知识点掌握详情
| 知识点ID | 知识点名称 | 所属笔记 | 掌握程度 | 状态 |
|----------|-----------|----------|----------|------|
`;

  Object.entries(data.fineGrainedMap).forEach(([noteFile, noteData]) => {
    if (noteData.sections) {
      noteData.sections.forEach((section, sIdx) => {
        const sectionScore = data.knowledgeMap[section.id] || 0;
        const sectionStatus = sectionScore >= 7 ? '已掌握' : sectionScore >= 4 ? '需巩固' : '薄弱点';
        content += `| ${section.id} | ${section.title} | ${noteFile} | ${sectionScore}/10 | ${sectionStatus} |\n`;

        if (section.subsections) {
          section.subsections.forEach((sub, subIdx) => {
            const subScore = data.knowledgeMap[sub.id] || 0;
            const subStatus = subScore >= 7 ? '已掌握' : subScore >= 4 ? '需巩固' : '薄弱点';
            content += `| ${sub.id} | ${sub.title} | ${noteFile} | ${subScore}/10 | ${subStatus} |\n`;
          });
        }
      });
    }
  });

  content += `
## 知识点掌握图谱
| 知识点 | 掌握程度(0-10) | 最后更新 | 备注 |
|--------|---------------|----------|------|
`;

  Object.entries(data.knowledgeMap).forEach(([point, level]) => {
    const status = level >= 7 ? '良好' : level >= 4 ? '一般' : '需加强';
    content += `| ${point} | ${level.toFixed(1)} | ${timestamp} | ${status} |\n`;
  });

  content += `
## 薄弱环节详细记录

### 高优先级
`;
  const highPriority = data.weakPoints.filter(p => p.priority === 'high' && p.status !== 'resolved');
  if (highPriority.length > 0) {
    highPriority.forEach(point => {
      content += `- [ ] ${point.name} - 掌握程度不足（${point.masteryLevel}/10）\n`;
      if (point.details) content += `  ${point.details}\n`;
    });
  } else {
    content += '- 无高优先级薄弱点\n';
  }

  content += `
### 中优先级
`;
  const mediumPriority = data.weakPoints.filter(p => p.priority === 'medium' && p.status !== 'resolved');
  if (mediumPriority.length > 0) {
    mediumPriority.forEach(point => {
      content += `- [ ] ${point.name} - 掌握程度不足（${point.masteryLevel}/10）\n`;
      if (point.details) content += `  ${point.details}\n`;
    });
  } else {
    content += '- 无中优先级薄弱点\n';
  }

  content += `
### 已解决
`;
  const resolved = data.weakPoints.filter(p => p.status === 'resolved');
  if (resolved.length > 0) {
    resolved.forEach(point => {
      content += `- [x] ${point.name} - 已掌握（${point.masteryLevel}/10）\n`;
    });
  } else {
    content += '- 暂无已解决薄弱点\n';
  }

  content += `
## 知识盲区
`;
  if (data.knowledgeGaps && data.knowledgeGaps.length > 0) {
    data.knowledgeGaps.forEach(gap => {
      content += `- [ ] ${gap.name}\n`;
      if (gap.note) content += `  - 所在笔记：${gap.note}\n`;
      if (gap.risk) content += `  - 风险：${gap.risk}\n`;
      if (gap.suggestion) content += `  - 建议：${gap.suggestion}\n`;
    });
  } else {
    content += '- 当前无知识盲区\n';
  }

  content += `
## 知识点询问记录
| 知识点 | 询问次数 | 最后询问时间 | 状态 |
|--------|----------|--------------|------|
`;

  if (data.questionRecords && data.questionRecords.length > 0) {
    data.questionRecords.forEach(record => {
      const date = record.lastAskedAt ? record.lastAskedAt.split('T')[0] : timestamp;
      content += `| ${record.knowledgePoint} | ${record.count} | ${date} | ${record.status} |\n`;
    });
  } else {
    content += '| 无记录 | - | - | - |\n';
  }

  content += `
## 学习诊断历史
`;
  if (data.diagnosisHistory && data.diagnosisHistory.length > 0) {
    data.diagnosisHistory.forEach((session, index) => {
      content += `
### 诊断 ${data.diagnosisHistory.length - index} - ${session.date || timestamp}
- **诊断内容**：${session.content || '未记录'}
- **发现薄弱点**：${session.weakPoints || '无'}
- **知识盲区**：${session.knowledgeGaps || '无新增'}
- **改进建议**：${session.suggestion || '继续当前学习节奏'}
- **诊断结果**：${session.result || '完成'}
`;
    });
  } else {
    content += '- 暂无诊断记录\n';
  }

  content += `
## 学习策略配置
- **诊断频率**：${data.strategy.diagnosisFrequency}
- **重点关注**：${data.strategy.focusAreas}
- **辅助方式**：${data.strategy.assistanceMethod}
- **改进跟踪**：${data.strategy.improvementTracking}

## 语言规范配置

### 检测到的编程语言
- **主要语言**：${data.languageConfig.mainLanguage || '未检测'}
- **语言版本**：${data.languageConfig.version || '未指定'}
- **规范文件**：${data.languageConfig.rulesFile || '未创建'}

### 规范检查配置
- **格式检查**：启用
- **注释检查**：启用
- **质量检查**：启用
- **安全检查**：启用

---
*最后更新：${timestamp}*
`;

  return content;
}

if (require.main === module) {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.error('用法：node update-teaching-strategy.js <进度记录路径> <诊断数据JSON>');
    process.exit(1);
  }

  const progressPath = args[0];
  const diagnosisData = JSON.parse(args[1]);

  const result = updateProgress(progressPath, diagnosisData);
  console.log(JSON.stringify(result, null, 2));
}

module.exports = { updateProgress };
