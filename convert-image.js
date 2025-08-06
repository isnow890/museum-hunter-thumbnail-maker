const sharp = require('sharp');
const fs = require('fs').promises;
const path = require('path');

// 설정
const CONFIG = {
  inputDir: './images',           // 원본 이미지 폴더
  outputDir: './thumbnails-hq',      // 변환된 이미지 폴더 (고화질)
  maxWidth: 800,                  // 최대 너비 (2배 증가)
  maxHeight: 800,                 // 최대 높이 (2배 증가)
  quality: 90,                    // WebP 품질 (1-100) - 향상
  format: 'webp',                 // 출력 형식 (webp, jpeg, png)
  preserveAspectRatio: true,      // 비율 유지 여부
  targetFileSize: 160,            // 목표 파일 크기 (KB) - 2배 증가
  
  // 비율별 최적 크기 설정 (모두 2배로 증가)
  sizePresets: {
    landscape: { width: 800, height: 600 },  // 가로형 (4:3)
    portrait: { width: 600, height: 800 },   // 세로형 (3:4)
    square: { width: 700, height: 700 }      // 정사각형
  }
};

// 지원되는 이미지 확장자
const SUPPORTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tiff', '.gif'];

/**
 * 폴더 생성 (없으면)
 */
async function ensureDir(dirPath) {
  try {
    await fs.access(dirPath);
  } catch {
    await fs.mkdir(dirPath, { recursive: true });
    console.log(`📁 Created directory: ${dirPath}`);
  }
}

/**
 * 이미지 비율에 따른 최적 크기 계산
 */
function calculateOptimalSize(width, height) {
  const aspectRatio = width / height;
  
  // 비율 기준 분류
  if (aspectRatio > 1.2) {
    // 가로형 (landscape)
    return CONFIG.sizePresets.landscape;
  } else if (aspectRatio < 0.8) {
    // 세로형 (portrait)
    return CONFIG.sizePresets.portrait;
  } else {
    // 정사각형에 가까움 (square)
    return CONFIG.sizePresets.square;
  }
}

/**
 * 비율을 유지하면서 최대 크기 내로 조정
 */
function calculateResizeWithAspectRatio(originalWidth, originalHeight, targetSize) {
  const aspectRatio = originalWidth / originalHeight;
  
  let newWidth, newHeight;
  
  if (aspectRatio > 1) {
    // 가로가 더 긴 경우
    newWidth = Math.min(targetSize.width, originalWidth);
    newHeight = Math.round(newWidth / aspectRatio);
    
    // 높이가 최대치를 초과하면 높이 기준으로 재계산
    if (newHeight > targetSize.height) {
      newHeight = targetSize.height;
      newWidth = Math.round(newHeight * aspectRatio);
    }
  } else {
    // 세로가 더 길거나 정사각형인 경우
    newHeight = Math.min(targetSize.height, originalHeight);
    newWidth = Math.round(newHeight * aspectRatio);
    
    // 너비가 최대치를 초과하면 너비 기준으로 재계산
    if (newWidth > targetSize.width) {
      newWidth = targetSize.width;
      newHeight = Math.round(newWidth / aspectRatio);
    }
  }
  
  return { width: newWidth, height: newHeight };
}

/**
 * 파일명에서 확장자를 제거하고 새 확장자 추가
 */
function getOutputFileName(inputFileName, newExtension = 'webp') {
  const nameWithoutExt = path.parse(inputFileName).name;
  return `${nameWithoutExt}.${newExtension}`;
}

/**
 * 단일 이미지 변환
 */
async function convertImage(inputPath, outputPath) {
  try {
    const stats = await fs.stat(inputPath);
    const inputSizeKB = Math.round(stats.size / 1024);

    // 원본 이미지 정보 읽기
    const metadata = await sharp(inputPath).metadata();
    const { width: originalWidth, height: originalHeight } = metadata;
    
    // 비율에 따른 최적 크기 계산
    const targetSize = calculateOptimalSize(originalWidth, originalHeight);
    const finalSize = calculateResizeWithAspectRatio(originalWidth, originalHeight, targetSize);
    
    console.log(`📐 ${path.basename(inputPath)}: ${originalWidth}x${originalHeight} → ${finalSize.width}x${finalSize.height}`);

    let sharpInstance = sharp(inputPath);

    // 스마트 리사이징
    sharpInstance = sharpInstance.resize(finalSize.width, finalSize.height, {
      fit: 'inside',  // 비율 유지하며 지정 크기 내에 맞춤
      withoutEnlargement: true  // 원본보다 크게 만들지 않음
    });

    // 포맷별 설정
    switch (CONFIG.format) {
      case 'webp':
        sharpInstance = sharpInstance.webp({ quality: CONFIG.quality });
        break;
      case 'jpeg':
        sharpInstance = sharpInstance.jpeg({ quality: CONFIG.quality });
        break;
      case 'png':
        sharpInstance = sharpInstance.png({ compressionLevel: 6 });
        break;
    }

    // 변환 실행
    await sharpInstance.toFile(outputPath);

    // 결과 확인
    const outputStats = await fs.stat(outputPath);
    const outputSizeKB = Math.round(outputStats.size / 1024);
    const compressionRatio = Math.round((1 - outputSizeKB / inputSizeKB) * 100);

    console.log(`✅ ${path.basename(outputPath)}: ${inputSizeKB}KB → ${outputSizeKB}KB (${compressionRatio}% 압축)`);
    
    return {
      success: true,
      originalSize: inputSizeKB,
      outputSize: outputSizeKB,
      compressionRatio,
      dimensions: finalSize
    };

  } catch (error) {
    console.error(`❌ Error converting ${inputPath}:`, error.message);
    return { success: false, error: error.message };
  }
}

/**
 * 폴더 내 모든 이미지 파일 가져오기
 */
async function getImageFiles(dirPath) {
  try {
    const files = await fs.readdir(dirPath);
    return files.filter(file => {
      const ext = path.extname(file).toLowerCase();
      return SUPPORTED_EXTENSIONS.includes(ext);
    });
  } catch (error) {
    console.error(`❌ Error reading directory ${dirPath}:`, error.message);
    return [];
  }
}

module.exports = {
  CONFIG,
  SUPPORTED_EXTENSIONS,
  ensureDir,
  calculateOptimalSize,
  calculateResizeWithAspectRatio,
  getOutputFileName,
  convertImage,
  getImageFiles
};
