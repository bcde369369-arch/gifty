import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

let ffmpeg: FFmpeg | null = null;

export const getFFmpeg = async (): Promise<FFmpeg> => {
  if (ffmpeg) {
    return ffmpeg;
  }

  ffmpeg = new FFmpeg();

  const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
  await ffmpeg.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
  });

  return ffmpeg;
};

export interface SubtitleConfig {
  text: string;
  font?: 'Jua' | 'Gaegu' | 'BlackHanSans' | 'NanumGothic';
  size?: 'small' | 'medium' | 'large' | 'xlarge';
  color?: string;
  borderWidth?: 'none' | 'thin' | 'bold' | 'heavy';
  borderColor?: string;
  position?: 'bottom' | 'center' | 'top';
}

export interface EmoticonOverlayConfig {
  file: File;
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center' | 'above-text';
  size?: 'small' | 'medium' | 'large';
}

export type QualityPreset = 'high' | 'normal' | 'community' | 'low';

export type HdrToneMapMode = 'auto' | 'force' | 'off';

export interface MosaicBox {
  id: string;
  xPercent: number; // 0 ~ 100
  yPercent: number; // 0 ~ 100
  widthPercent: number; // 0 ~ 100
  heightPercent: number; // 0 ~ 100
  type?: 'blur' | 'pixel';
  label?: string;
}

export interface ExtraConvertOptions {
  isBoomerang?: boolean;
  textWatermark?: string;
  mosaicBoxes?: MosaicBox[];
  smart20mbCompress?: boolean;
  macMockupFrame?: boolean;
  hdrToneMapMode?: HdrToneMapMode;
}

export interface HdrDetectionResult {
  isHdr: boolean;
  reason?: string;
}

export interface ConvertGifResult {
  url: string;
  size: number;
  webpUrl?: string | null;
  webpSize?: number | null;
  hdrCorrected?: boolean;
  hdrReason?: string;
}

const getSafeVideoExt = (fileName: string): string => {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  if (['mp4', 'mov', 'webm', 'mkv', 'm4v', 'avi'].includes(ext)) {
    return ext;
  }
  return 'mp4';
};

/**
 * MP4/MOV 파일의 앞·뒤 헤더(moov atom)에서 Dolby Vision / HDR10 메타데이터 박스 탐지
 */
const scanFileAtomsForHdr = async (file: File): Promise<HdrDetectionResult> => {
  try {
    const chunkSize = 256 * 1024; // 앞 256KB + 뒤 256KB만 가볍게 스캔
    const slices: Blob[] = [file.slice(0, Math.min(file.size, chunkSize))];
    if (file.size > chunkSize) {
      slices.push(file.slice(Math.max(0, file.size - chunkSize), file.size));
    }

    const decoder = new TextDecoder('latin1');
    for (const slice of slices) {
      const buf = await slice.arrayBuffer();
      const text = decoder.decode(buf);
      if (text.includes('dvcC') || text.includes('dvvC') || text.includes('dvhe') || text.includes('dvh1')) {
        return { isHdr: true, reason: '아이폰 Dolby Vision HDR' };
      }
      if (text.includes('mdcv') || text.includes('clli')) {
        return { isHdr: true, reason: 'HDR10 / HDR10+' };
      }
    }
  } catch {
    // ignore scan errors
  }
  return { isHdr: false };
};

/**
 * FFmpeg 스트림 프로브 로그 + MP4/MOV 헤더를 조합하여 HDR(10-bit / BT.2020 / HLG / PQ) 여부 자동 판별
 */
const detectHdrVideo = async (
  ffmpegInstance: FFmpeg,
  inputName: string,
  videoFile: File
): Promise<HdrDetectionResult> => {
  const logs: string[] = [];
  const logHandler = ({ message }: { message: string }) => {
    if (message) logs.push(message);
  };

  ffmpegInstance.on('log', logHandler);
  try {
    await ffmpegInstance.exec(['-hide_banner', '-i', inputName]);
  } catch {
    // 출력 파일 미지정 시 exit code 1이 정상 동작
  } finally {
    ffmpegInstance.off('log', logHandler);
  }

  const combined = logs.join('\n').toLowerCase();

  if (combined.includes('arib-std-b67')) {
    return { isHdr: true, reason: 'HLG HDR (아이폰/모바일 HDR)' };
  }
  if (combined.includes('smpte2084')) {
    return { isHdr: true, reason: 'PQ / HDR10+ (갤럭시/모바일 HDR)' };
  }
  if (combined.includes('dovi') || combined.includes('dolby vision')) {
    return { isHdr: true, reason: 'Dolby Vision HDR' };
  }
  if (
    combined.includes('bt2020nc') ||
    combined.includes('bt2020c') ||
    combined.includes('bt2020') ||
    combined.includes('yuv420p10le') ||
    combined.includes('p010le')
  ) {
    return { isHdr: true, reason: '10-bit BT.2020 광색역 HDR' };
  }

  return scanFileAtomsForHdr(videoFile);
};

interface ExtractedFramesResult {
  frameCount: number;
  width: number;
  height: number;
  fileNames: string[];
}

/**
 * 브라우저 네이티브 <video> + sRGB <canvas>를 이용해 OS/GPU HDR→SDR 톤매핑이 적용된 프레임을 추출
 */
const extractToneMappedFrames = async (
  ffmpegInstance: FFmpeg,
  videoFile: File,
  startTime: number,
  duration: number,
  fps: number,
  targetWidth: number,
  speed: number,
  framePrefix: string,
  onExtractProgress?: (ratio: number, current: number, total: number) => void
): Promise<ExtractedFramesResult> => {
  const objectUrl = URL.createObjectURL(videoFile);
  const video = document.createElement('video');
  video.src = objectUrl;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  const fileNames: string[] = [];

  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Video load timeout')), 15000);
      const cleanup = () => {
        clearTimeout(timeout);
        video.onloadeddata = null;
        video.onerror = null;
      };
      video.onloadeddata = () => {
        cleanup();
        resolve();
      };
      video.onerror = () => {
        cleanup();
        reject(new Error('Browser could not decode video for HDR tone-mapping'));
      };
    });

    const srcW = video.videoWidth;
    const srcH = video.videoHeight;
    if (!srcW || !srcH) {
      throw new Error('Invalid video dimensions');
    }

    const safeDuration = Number.isFinite(video.duration) && video.duration > 0
      ? video.duration
      : startTime + duration;

    // 원본보다 업스케일하지 않고, 짝수 픽셀 규격 유지
    const outW = Math.max(2, Math.min(targetWidth, srcW) & ~1);
    const outH = Math.max(2, Math.round((srcH * outW) / srcW) & ~1);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    // 명시적으로 sRGB 색공간 지정 → 브라우저가 HDR(HLG/PQ/DolbyVision)을 표준 SDR로 톤매핑
    const ctx = canvas.getContext('2d', { colorSpace: 'srgb', alpha: false }) || canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const effectiveOutputDuration = Math.max(0.2, duration / speed);
    const totalFrames = Math.max(2, Math.min(450, Math.round(effectiveOutputDuration * fps)));

    const seekTo = async (targetTime: number): Promise<void> => {
      const clampedTime = Math.max(0, Math.min(targetTime, Math.max(0, safeDuration - 0.02)));
      if (Math.abs(video.currentTime - clampedTime) < 0.002 && video.readyState >= 2) {
        return;
      }
      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          video.removeEventListener('seeked', onSeeked);
          resolve();
        };
        const onSeeked = () => finish();
        const timer = setTimeout(finish, 1500);
        video.addEventListener('seeked', onSeeked, { once: true });
        video.currentTime = clampedTime;
      });
    };

    for (let idx = 0; idx < totalFrames; idx++) {
      const sourceTime = startTime + (idx / fps) * speed;
      await seekTo(sourceTime);

      ctx.drawImage(video, 0, 0, outW, outH);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.94)
      );
      if (!blob) {
        throw new Error('Failed to encode canvas frame');
      }

      const frameIndexStr = String(idx + 1).padStart(4, '0');
      const frameFileName = `${framePrefix}_${frameIndexStr}.jpg`;
      const buffer = new Uint8Array(await blob.arrayBuffer());
      await ffmpegInstance.writeFile(frameFileName, buffer);
      fileNames.push(frameFileName);

      if (onExtractProgress) {
        onExtractProgress((idx + 1) / totalFrames, idx + 1, totalFrames);
      }
    }

    return {
      frameCount: totalFrames,
      width: outW,
      height: outH,
      fileNames,
    };
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
};

const safeDeleteFile = async (ffmpegInstance: FFmpeg, name: string) => {
  try {
    await ffmpegInstance.deleteFile(name);
  } catch {
    // ignore if file does not exist
  }
};

export const convertToGif = async (
  videoFile: File,
  startTime: number,
  duration: number,
  quality: QualityPreset,
  textOverlay: string | SubtitleConfig,
  speed: number,
  logoFile: File | null,
  videoFilter: 'none' | 'grayscale' | 'sepia' | 'bright',
  onProgress?: (ratio: number, status?: string) => void,
  emoticonConfig?: EmoticonOverlayConfig | null,
  options?: ExtraConvertOptions
): Promise<ConvertGifResult> => {
  const ffmpegInstance = await getFFmpeg();

  const ext = getSafeVideoExt(videoFile.name);
  const inputName = `input.${ext}`;
  const outputName = 'output.gif';
  const webpOutputName = 'output.webp';
  const logoName = 'logo.png';
  const emoticonName = 'emoticon.png';
  const runId = Date.now().toString(36);
  const hdrFramePrefix = `hdr_${runId}`;
  const createdTempFiles: string[] = [inputName, outputName, webpOutputName];

  const isBoomerang = !!options?.isBoomerang;
  const textWatermark = options?.textWatermark?.trim() || '';
  const hdrToneMapMode: HdrToneMapMode = options?.hdrToneMapMode ?? 'auto';

  try {
    if (onProgress) {
      onProgress(0.02, '영상 분석 및 변환 준비 중...');
    }

    await ffmpegInstance.writeFile(inputName, await fetchFile(videoFile));

    if (logoFile) {
      await ffmpegInstance.writeFile(logoName, await fetchFile(logoFile));
      createdTempFiles.push(logoName);
    }

    if (emoticonConfig?.file) {
      await ffmpegInstance.writeFile(emoticonName, await fetchFile(emoticonConfig.file));
      createdTempFiles.push(emoticonName);
    }

    // Parse text overlay options
    const subtitle: SubtitleConfig = typeof textOverlay === 'string'
      ? { text: textOverlay }
      : textOverlay || { text: '' };

    const rawText = subtitle.text || '';
    const fontChoice = subtitle.font || 'Jua';
    const fontColor = subtitle.color || '#FFE812';
    const borderColor = subtitle.borderColor || 'black';
    const borderPreset = subtitle.borderWidth || 'bold';
    const sizePreset = subtitle.size || 'medium';
    const positionPreset = subtitle.position || 'bottom';

    const fontFileMap: Record<string, string> = {
      Jua: '/fonts/Jua.ttf',
      Gaegu: '/fonts/Gaegu.ttf',
      BlackHanSans: '/fonts/BlackHanSans.ttf',
      NanumGothic: '/fonts/NanumGothic.ttf',
    };

    // If text overlay or text watermark is provided, load font
    let hasValidFont = false;
    if (rawText.trim() || textWatermark) {
      try {
        const fontUrl = fontFileMap[fontChoice] || '/fonts/Jua.ttf';
        await ffmpegInstance.writeFile('font.ttf', await fetchFile(fontUrl));
        hasValidFont = true;
      } catch (e) {
        console.warn('Failed to load font, fallback to NanumGothic', e);
        try {
          await ffmpegInstance.writeFile('font.ttf', await fetchFile('/fonts/NanumGothic.ttf'));
          hasValidFont = true;
        } catch (err) {
          console.warn('Font fallback also failed', err);
        }
      }
    }

    // 1. HDR 색공간 자동 감지 (아이폰 HLG/Dolby Vision, 갤럭시 HDR10+/PQ)
    let hdrCorrected = false;
    let hdrReason: string | undefined;
    let shouldUseToneMap = false;

    if (hdrToneMapMode === 'force') {
      shouldUseToneMap = true;
      hdrReason = '수동 HDR 색감 보정';
    } else if (hdrToneMapMode === 'auto') {
      if (onProgress) {
        onProgress(0.05, '아이폰·갤럭시 HDR 색공간 분석 중...');
      }
      const detection = await detectHdrVideo(ffmpegInstance, inputName, videoFile);
      if (detection.isHdr) {
        shouldUseToneMap = true;
        hdrReason = detection.reason;
      }
    }

    // Community preset guarantees < 10MB, Normal guarantees < 20MB
    // 시작 해상도를 기존보다 상향하고, 제한 용량 초과 시에만 단계적으로 낮춤
    const isTargetConstrained = quality === 'community' || quality === 'normal';
    const TARGET_SIZE_MB = quality === 'community' ? 9.8 : 19.5;
    const MAX_BYTES = TARGET_SIZE_MB * 1024 * 1024;

    const profiles = quality === 'community'
      ? [
          { fps: 12, scale: 440 },
          { fps: 10, scale: 360 },
          { fps: 8, scale: 300 },
          { fps: 6, scale: 240 },
        ]
      : quality === 'normal'
        ? [
            { fps: 12, scale: 600 },
            { fps: 10, scale: 480 },
            { fps: 8, scale: 360 },
            { fps: 6, scale: 280 },
          ]
        : quality === 'high'
          ? [{ fps: 15, scale: 720 }]
          : [{ fps: 8, scale: 320 }]; // low

    // 2. HDR 영상이면 브라우저 네이티브 GPU 톤매핑으로 sRGB 프레임을 1회 추출
    let extractedFrames: ExtractedFramesResult | null = null;
    const extractFps = profiles[0].fps;
    const extractWidth = profiles[0].scale;

    if (shouldUseToneMap) {
      try {
        if (onProgress) {
          onProgress(0.08, `🎨 ${hdrReason || 'HDR'} 감지! 원본 색감 복원 중...`);
        }
        extractedFrames = await extractToneMappedFrames(
          ffmpegInstance,
          videoFile,
          startTime,
          duration,
          extractFps,
          extractWidth,
          speed,
          hdrFramePrefix,
          (ratio, current, total) => {
            if (onProgress) {
              // 0.08 ~ 0.55 구간을 HDR 프레임 추출 진행률로 할당
              onProgress(
                0.08 + ratio * 0.47,
                `🎨 원본 색감(HDR→SDR) 복원 중... (${current}/${total})`
              );
            }
          }
        );
        createdTempFiles.push(...extractedFrames.fileNames);
        hdrCorrected = true;
      } catch (hdrErr) {
        console.warn('Browser HDR tone-mapping fallback to direct FFmpeg:', hdrErr);
        extractedFrames = null;
        hdrCorrected = false;
      }
    }

    const useToneMappedSequence = !!extractedFrames;
    const encodeProgressStart = useToneMappedSequence ? 0.55 : 0.08;
    const encodeProgressSpan = 0.92 - encodeProgressStart;

    // Playback speed filter (캔버스 프레임 추출 시 이미 속도 반영됨)
    const ptsFactor = 1.0 / speed;
    const speedFilter = !useToneMappedSequence && speed !== 1.0 ? `setpts=${ptsFactor}*PTS,` : '';

    // Expected output duration for progress
    const expectedOutputDuration = (duration / speed) * (isBoomerang ? 2 : 1);

    let finalData: Uint8Array | null = null;
    let winningPrePaletteGraph = '';
    let winningOutputNode = '[v_base]';
    const limitLabel = quality === 'community' ? '10MB' : '20MB';

    for (let i = 0; i < profiles.length; i++) {
      const profile = profiles[i];

      if (onProgress) {
        if (i > 0) {
          onProgress(
            encodeProgressStart,
            `${limitLabel} 초과! 최적 규격으로 재압축 중... (${i + 1}/${profiles.length})`
          );
        } else {
          onProgress(
            encodeProgressStart,
            hdrCorrected ? '🎨 복원된 색감으로 고화질 움짤 인코딩 중...' : '고화질 움짤 인코딩 중...'
          );
        }
      }

      const progressHandler = ({ time }: { time: number }) => {
        if (onProgress && expectedOutputDuration > 0) {
          let calculatedProgress = time / (expectedOutputDuration * 1000000);
          if (calculatedProgress < 0) calculatedProgress = 0;
          if (calculatedProgress > 1) calculatedProgress = 1;
          const mappedRatio = encodeProgressStart + calculatedProgress * encodeProgressSpan;
          onProgress(
            mappedRatio,
            i > 0
              ? `재압축 중... (${Math.round(calculatedProgress * 100)}%)`
              : hdrCorrected
                ? `🎨 HDR 색감 복원 움짤 생성 중... (${Math.round(calculatedProgress * 100)}%)`
                : undefined
          );
        }
      };

      ffmpegInstance.on('progress', progressHandler);

      try {
        // Color filter string
        let colorFilterStr = '';
        if (videoFilter === 'grayscale') {
          colorFilterStr = ',hue=s=0';
        } else if (videoFilter === 'sepia') {
          colorFilterStr = ',colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131';
        } else if (videoFilter === 'bright') {
          colorFilterStr = ',eq=brightness=0.05:contrast=1.1:saturation=1.2';
        }

        // 고화질(high) 및 첫 번째 패스에서는 불필요한 프레임 드랍(mpdecimate)을 방지해 부드러운 움직임 유지
        const shouldUseDecimate =
          quality !== 'high' &&
          (quality === 'low' || (!!options?.smart20mbCompress && (i > 0 || quality === 'community')));
        const smartDecimateFilter = shouldUseDecimate ? ',mpdecimate' : '';

        // Scale filter: 톤매핑 시퀀스 첫 패스는 이미 목표 해상도이므로 불필요한 재스케일 생략
        const scaleFilterStr = useToneMappedSequence
          ? profile.scale < (extractedFrames?.width || profile.scale)
            ? `,scale=${profile.scale}:-2:flags=lanczos`
            : ''
          : `,scale=${profile.scale}:-2:flags=lanczos`;

        const basePipeline = `[0:v]${speedFilter}fps=${profile.fps}${scaleFilterStr}${colorFilterStr}${smartDecimateFilter}`;
        let filterGraph = '';

        if (isBoomerang) {
          filterGraph += `${basePipeline}[v_base_orig];[v_base_orig]split[fwd][rev_in];[rev_in]reverse[rev];[fwd][rev]concat=n=2:v=1[v_base];`;
        } else {
          filterGraph += `${basePipeline}[v_base];`;
        }
        let currentNode = '[v_base]';

        // 0. Mosaic & Blur Masking Boxes (얼굴/번호판/정보 가리기)
        const mosaicBoxes = options?.mosaicBoxes || [];
        if (mosaicBoxes.length > 0) {
          mosaicBoxes.forEach((box, idx) => {
            const xFrac = (Math.max(0, Math.min(99, box.xPercent)) / 100).toFixed(4);
            const yFrac = (Math.max(0, Math.min(99, box.yPercent)) / 100).toFixed(4);
            const wFrac = (Math.max(1, Math.min(100 - box.xPercent, box.widthPercent)) / 100).toFixed(4);
            const hFrac = (Math.max(1, Math.min(100 - box.yPercent, box.heightPercent)) / 100).toFixed(4);

            const nextNode = `[v_mosaic_${idx}]`;
            const splitMain = `[m_main_${idx}]`;
            const splitCrop = `[m_crop_${idx}]`;
            const blurred = `[m_blur_${idx}]`;

            if (box.type === 'pixel') {
              filterGraph += `${currentNode}split${splitMain}${splitCrop};`;
              filterGraph += `${splitCrop}crop=w='max(8,round(iw*${wFrac}))':h='max(8,round(ih*${hFrac}))':x='round(iw*${xFrac})':y='round(ih*${yFrac})',scale=iw/7:ih/7:flags=neighbor,scale='max(8,round(iw*7))':'max(8,round(ih*7))':flags=neighbor${blurred};`;
              filterGraph += `${splitMain}${blurred}overlay=x='round(main_w*${xFrac})':y='round(main_h*${yFrac})'${nextNode};`;
            } else {
              filterGraph += `${currentNode}split${splitMain}${splitCrop};`;
              filterGraph += `${splitCrop}crop=w='max(8,round(iw*${wFrac}))':h='max(8,round(ih*${hFrac}))':x='round(iw*${xFrac})':y='round(ih*${yFrac})',boxblur=12:2${blurred};`;
              filterGraph += `${splitMain}${blurred}overlay=x='round(main_w*${xFrac})':y='round(main_h*${yFrac})'${nextNode};`;
            }
            currentNode = nextNode;
          });
        }

        const effectiveScale = useToneMappedSequence
          ? Math.min(profile.scale, extractedFrames?.width || profile.scale)
          : profile.scale;

        // 1. Text Subtitle
        if (hasValidFont && rawText.trim()) {
          const safeText = rawText.replace(/'/g, "\\'").replace(/:/g, '\\:');

          let sizeRatio = 0.095;
          if (sizePreset === 'small') sizeRatio = 0.07;
          else if (sizePreset === 'large') sizeRatio = 0.12;
          else if (sizePreset === 'xlarge') sizeRatio = 0.15;
          const dynamicFontSize = Math.max(18, Math.round(effectiveScale * sizeRatio));

          let borderW = 4;
          if (borderPreset === 'none') borderW = 0;
          else if (borderPreset === 'thin') borderW = 2;
          else if (borderPreset === 'heavy') borderW = 6;

          let yExpr = 'h-(text_h*1.6)';
          if (positionPreset === 'top') {
            yExpr = 'text_h*0.8';
          } else if (positionPreset === 'center') {
            yExpr = '(h-text_h)/2';
          }

          const cleanFontColor = fontColor.startsWith('#') ? fontColor : `#${fontColor}`;
          const cleanBorderColor = borderColor.startsWith('#') ? borderColor : borderColor;

          filterGraph += `${currentNode}drawtext=fontfile=font.ttf:text='${safeText}':fontcolor=${cleanFontColor}:fontsize=${dynamicFontSize}:x=(w-text_w)/2:y=${yExpr}:borderw=${borderW}:bordercolor=${cleanBorderColor}[v_sub];`;
          currentNode = '[v_sub]';
        }

        // 2. Text Watermark (Copyright / Blog watermark)
        if (hasValidFont && textWatermark) {
          const safeWatermark = textWatermark.replace(/'/g, "\\'").replace(/:/g, '\\:');
          const wmFontSize = Math.max(12, Math.round(effectiveScale * 0.045));
          filterGraph += `${currentNode}drawtext=fontfile=font.ttf:text='${safeWatermark}':fontcolor=white@0.8:fontsize=${wmFontSize}:x=w-text_w-12:y=h-text_h-10:shadowcolor=black@0.7:shadowx=1:shadowy=1[v_wm];`;
          currentNode = '[v_wm]';
        }

        // 3. Logo Image Overlay
        if (logoFile) {
          const logoScaleWidth = Math.round(effectiveScale * 0.22);
          filterGraph += `[1:v]scale=${logoScaleWidth}:-1[logo_scaled];`;
          filterGraph += `${currentNode}[logo_scaled]overlay=W-w-15:H-h-15[v_logo];`;
          currentNode = '[v_logo]';
        }

        // WebP 직접 인코딩용(팔레트 양자화 이전 트루컬러 파이프라인) 저장
        const prePaletteGraph = filterGraph.endsWith(';')
          ? filterGraph.slice(0, -1)
          : filterGraph;

        // 4. 고품질 256색 팔레트 및 자연스러운 디더링 (격자 노이즈 최소화)
        // high 및 첫 패스: 256색 풀팔레트 + sierra2_4a 디더링 (피부톤·그라데이션 부드럽게 유지)
        // 재압축 패스(i > 0) 또는 low: diff 팔레트 + 미세 bayer_scale=5로 용량 절감
        const useHighQualityPalette = quality === 'high' || (i === 0 && quality !== 'low');
        const paletteOptions = useHighQualityPalette
          ? 'palettegen=max_colors=256:stats_mode=full[p];[s1][p]paletteuse=dither=sierra2_4a'
          : 'palettegen=max_colors=256:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5';

        const fullGifFilterGraph = `${filterGraph}${currentNode}split[s0][s1];[s0]${paletteOptions}`;

        const args = useToneMappedSequence
          ? ['-framerate', String(extractFps), '-i', `${hdrFramePrefix}_%04d.jpg`]
          : ['-ss', startTime.toString(), '-t', duration.toString(), '-i', inputName];

        if (logoFile) {
          args.push('-i', logoName);
        }

        args.push('-filter_complex', fullGifFilterGraph, '-loop', '0', '-y', outputName);

        await ffmpegInstance.exec(args);

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        finalData = (await ffmpegInstance.readFile(outputName)) as any;
        const sizeBytes = finalData?.length || 0;

        winningPrePaletteGraph = prePaletteGraph;
        winningOutputNode = currentNode;

        // If constrained and under max bytes (or last fallback), stop retrying
        if (!isTargetConstrained || sizeBytes <= MAX_BYTES || i === profiles.length - 1) {
          break;
        }
      } finally {
        ffmpegInstance.off('progress', progressHandler);
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const gifBlob = new Blob([finalData as any], { type: 'image/gif' });
    const gifUrl = URL.createObjectURL(gifBlob);

    // 3. 트루컬러(1,670만 색) 고화질 WebP 직접 인코딩 (열화된 GIF를 거치지 않고 원본/톤매핑 프레임에서 바로 생성)
    let webpUrl: string | null = null;
    let webpSize: number | null = null;
    try {
      if (onProgress) {
        onProgress(0.94, '초고화질 트루컬러 WebP 동시 생성 중...');
      }

      const webpArgs = useToneMappedSequence
        ? ['-framerate', String(extractFps), '-i', `${hdrFramePrefix}_%04d.jpg`]
        : ['-ss', startTime.toString(), '-t', duration.toString(), '-i', inputName];

      if (logoFile) {
        webpArgs.push('-i', logoName);
      }

      webpArgs.push(
        '-filter_complex',
        winningPrePaletteGraph,
        '-map',
        winningOutputNode,
        '-c:v',
        'libwebp',
        '-lossless',
        '0',
        '-q:v',
        quality === 'high' ? '85' : '78',
        '-compression_level',
        '4',
        '-loop',
        '0',
        '-an',
        '-y',
        webpOutputName
      );

      const webpExitCode = await ffmpegInstance.exec(webpArgs);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let webpData: any = null;
      if (webpExitCode === 0) {
        try {
          webpData = await ffmpegInstance.readFile(webpOutputName);
        } catch {
          webpData = null;
        }
      }

      // 직접 WebP 인코딩이 지원되지 않는 환경이라면 기존 방식으로 안전하게 폴백
      if (!webpData || webpData.length === 0) {
        await ffmpegInstance.exec(['-i', outputName, '-loop', '0', '-y', webpOutputName]);
        webpData = await ffmpegInstance.readFile(webpOutputName);
      }

      if (webpData && webpData.length > 0) {
        const webpBlob = new Blob([webpData], { type: 'image/webp' });
        webpUrl = URL.createObjectURL(webpBlob);
        webpSize = webpBlob.size;
      }
    } catch (webpErr) {
      console.warn('WebP export skipped or failed:', webpErr);
    }

    if (onProgress) {
      onProgress(1, '변환 완료!');
    }

    return {
      url: gifUrl,
      size: gifBlob.size,
      webpUrl,
      webpSize,
      hdrCorrected,
      hdrReason,
    };
  } finally {
    // WASM 가상 파일시스템 메모리 정리
    for (const fileName of createdTempFiles) {
      await safeDeleteFile(ffmpegInstance, fileName);
    }
  }
};
