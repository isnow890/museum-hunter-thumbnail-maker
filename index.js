const { 
  CONFIG, 
  SUPPORTED_EXTENSIONS, 
  ensureDir, 
  convertImage, 
  getImageFiles, 
  getOutputFileName 
} = require('./convert-image');
const path = require('path');

/**
 * 메인 처리 함수
 */
async function main() {
  console.log('🖼️  썸네일 변환 시작');
  console.log(`📂 입력 폴더: ${CONFIG.inputDir}`);
  console.log(`📁 출력 폴더: ${CONFIG.outputDir}`);
  console.log(`🎯 목표 형식: ${CONFIG.format.toUpperCase()}`);
  console.log(`⚙️  품질: ${CONFIG.quality}%\n`);

  try {
    // 출력 폴더 생성
    await ensureDir(CONFIG.outputDir);

    // 이미지 파일 목록 가져오기
    const imageFiles = await getImageFiles(CONFIG.inputDir);
    
    if (imageFiles.length === 0) {
      console.log(`⚠️  ${CONFIG.inputDir} 폴더에 지원되는 이미지 파일이 없습니다.`);
      console.log(`지원 형식: ${SUPPORTED_EXTENSIONS.join(', ')}`);
      return;
    }

    console.log(`📊 총 ${imageFiles.length}개의 이미지 파일을 찾았습니다.\n`);

    // 통계 변수
    let successCount = 0;
    let totalOriginalSize = 0;
    let totalOutputSize = 0;

    // 각 이미지 처리
    for (const file of imageFiles) {
      const inputPath = path.join(CONFIG.inputDir, file);
      const outputFileName = getOutputFileName(file, CONFIG.format);
      const outputPath = path.join(CONFIG.outputDir, outputFileName);

      const result = await convertImage(inputPath, outputPath);
      
      if (result.success) {
        successCount++;
        totalOriginalSize += result.originalSize;
        totalOutputSize += result.outputSize;
      }
    }

    // 최종 결과 출력
    console.log('\n' + '='.repeat(50));
    console.log('📈 변환 완료 요약');
    console.log('='.repeat(50));
    console.log(`✅ 성공: ${successCount}/${imageFiles.length}개`);
    console.log(`💾 총 용량: ${totalOriginalSize}KB → ${totalOutputSize}KB`);
    
    if (totalOriginalSize > 0) {
      const totalCompressionRatio = Math.round((1 - totalOutputSize / totalOriginalSize) * 100);
      const savedSize = totalOriginalSize - totalOutputSize;
      console.log(`🎯 전체 압축률: ${totalCompressionRatio}% (${savedSize}KB 절약)`);
    }
    
    console.log(`📁 썸네일 저장 위치: ${CONFIG.outputDir}`);

  } catch (error) {
    console.error('❌ 처리 중 오류 발생:', error.message);
  }
}

// 스크립트 직접 실행 시 메인 함수 호출
if (require.main === module) {
  main().catch(error => {
    console.error('💥 치명적 오류:', error);
    process.exit(1);
  });
}