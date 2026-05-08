const uploadInput = document.getElementById("upload");
const compressBtn = document.getElementById("compressBtn");
const info = document.getElementById("info");
const download = document.getElementById("download");
const fileName = document.getElementById("fileName");
const targetSize = document.getElementById("targetSize");
const sizeUnit = document.getElementById("sizeUnit");
const outputFormat = document.getElementById("outputFormat");
const widthInput = document.getElementById("widthInput");
const heightInput = document.getElementById("heightInput");
const dropZone = document.getElementById("dropZone");
const batchSummary = document.getElementById("batchSummary");
const batchNav = document.getElementById("batchNav");
const prevFileBtn = document.getElementById("prevFileBtn");
const nextFileBtn = document.getElementById("nextFileBtn");
const slideIndicator = document.getElementById("slideIndicator");
const processAllBtn = document.getElementById("processAllBtn");
const downloadAllBtn = document.getElementById("downloadAllBtn");

const originalPreview = document.getElementById("originalPreview");
const originalEmpty = document.getElementById("originalEmpty");
const originalTag = document.getElementById("originalTag");
const originalName = document.getElementById("originalName");
const originalFormat = document.getElementById("originalFormat");
const originalSize = document.getElementById("originalSize");
const originalWidth = document.getElementById("originalWidth");
const originalHeight = document.getElementById("originalHeight");

const processedPreview = document.getElementById("processedPreview");
const processedEmpty = document.getElementById("processedEmpty");
const processedTag = document.getElementById("processedTag");
const processedName = document.getElementById("processedName");
const processedFormat = document.getElementById("processedFormat");
const processedSize = document.getElementById("processedSize");
const processedWidth = document.getElementById("processedWidth");
const processedHeight = document.getElementById("processedHeight");

const compareChip = document.getElementById("compareChip");
const compareOriginalSize = document.getElementById("compareOriginalSize");
const compareProcessedSize = document.getElementById("compareProcessedSize");
const compareSaved = document.getElementById("compareSaved");
const compareFormat = document.getElementById("compareFormat");

const MAX_FILES = 5;
let fileEntries = [];
let activeIndex = -1;
let currentDownloadUrl = null;

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) {
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  return (bytes / 1024).toFixed(2) + " KB";
}

function typeToLabel(fileType) {
  if (fileType === "image/png") {
    return "PNG";
  }

  if (fileType === "image/webp") {
    return "WebP";
  }

  return "JPG / JPEG";
}

function setStatus(message, isWarning) {
  info.textContent = message;
  info.classList.toggle("warning", Boolean(isWarning));
}

function clearDownloadUrl() {
  if (currentDownloadUrl) {
    URL.revokeObjectURL(currentDownloadUrl);
    currentDownloadUrl = null;
  }
}

function getActiveEntry() {
  if (activeIndex < 0 || activeIndex >= fileEntries.length) {
    return null;
  }

  return fileEntries[activeIndex];
}

function allFilesSameType() {
  if (fileEntries.length < 2) {
    return false;
  }

  const firstType = (fileEntries[0].file.type || "").toLowerCase();
  return fileEntries.every(function (entry) {
    return (entry.file.type || "").toLowerCase() === firstType;
  });
}

function processedCount() {
  return fileEntries.filter(function (entry) {
    return Boolean(entry.processed);
  }).length;
}

function resetOriginalPanel() {
  originalPreview.hidden = true;
  originalPreview.removeAttribute("src");
  originalEmpty.hidden = false;
  originalTag.textContent = "Waiting";
  originalName.textContent = "-";
  originalFormat.textContent = "-";
  originalSize.textContent = "-";
  originalWidth.textContent = "-";
  originalHeight.textContent = "-";
  compareOriginalSize.textContent = "-";
}

function resetProcessedPanel() {
  processedPreview.hidden = true;
  processedPreview.removeAttribute("src");
  processedEmpty.hidden = false;
  processedTag.textContent = "Not ready";
  processedName.textContent = "-";
  processedFormat.textContent = "-";
  processedSize.textContent = "-";
  processedWidth.textContent = "-";
  processedHeight.textContent = "-";
  compareChip.textContent = "Waiting for output";
  compareProcessedSize.textContent = "-";
  compareSaved.textContent = "-";
  compareFormat.textContent = "-";
  clearDownloadUrl();
  download.style.display = "none";
  download.removeAttribute("href");
}

function updateComparePanel(originalBytes, processedBytes, outputType) {
  compareOriginalSize.textContent = formatBytes(originalBytes);
  compareProcessedSize.textContent = formatBytes(processedBytes);
  compareFormat.textContent = typeToLabel(outputType);

  const diff = originalBytes - processedBytes;
  const percent = ((Math.abs(diff) / originalBytes) * 100).toFixed(1);

  if (diff >= 0) {
    compareSaved.textContent = formatBytes(diff) + " (" + percent + "%)";
    compareChip.textContent = "Smaller than original";
    return;
  }

  compareSaved.textContent = "+" + formatBytes(Math.abs(diff)) + " (" + percent + "%)";
  compareChip.textContent = "Larger than original";
}

function getSelectedOutputType(file) {
  if (outputFormat.value !== "original") {
    return outputFormat.value;
  }

  return file.type || "image/jpeg";
}

function getExtensionForType(fileType) {
  if (fileType === "image/png") {
    return ".png";
  }

  if (fileType === "image/webp") {
    return ".webp";
  }

  return ".jpg";
}

function getOutputName(file, fileType) {
  const dotIndex = file.name.lastIndexOf(".");
  const rawBase = dotIndex > 0 ? file.name.slice(0, dotIndex) : file.name;
  const cleanedBase = rawBase
    .replace(/([._-])?(processed|compressed|converted)$/i, "")
    .replace(/[.\s_-]+$/g, "")
    .trim();
  const safeBase = cleanedBase || "image";
  const action =
    outputFormat.value === "original"
      ? "compressed"
      : outputFormat.value === "image/png"
        ? "converted-png"
        : outputFormat.value === "image/webp"
          ? "converted-webp"
          : "converted-jpg";

  return safeBase + "-" + action + getExtensionForType(fileType);
}

function getTargetBytes() {
  const sizeValue = Number(targetSize.value);

  if (!sizeValue || sizeValue <= 0) {
    return 0;
  }

  if (sizeUnit.value === "mb") {
    return sizeValue * 1024 * 1024;
  }

  return sizeValue * 1024;
}

function readAsDataUrl(fileOrBlob) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();

    reader.onload = function () {
      resolve(reader.result);
    };

    reader.onerror = function () {
      reject(new Error("File read failed."));
    };

    reader.readAsDataURL(fileOrBlob);
  });
}

function loadImageFromDataUrl(dataUrl) {
  return new Promise(function (resolve, reject) {
    const image = new Image();

    image.onload = function () {
      resolve(image);
    };

    image.onerror = function () {
      reject(new Error("Image load failed."));
    };

    image.src = dataUrl;
  });
}

async function getImageInfo(fileOrBlob) {
  const dataUrl = await readAsDataUrl(fileOrBlob);
  const image = await loadImageFromDataUrl(dataUrl);

  return {
    dataUrl: dataUrl,
    width: image.naturalWidth,
    height: image.naturalHeight
  };
}

function getTargetDimensions(originalWidthValue, originalHeightValue) {
  const inputWidth = Number(widthInput.value);
  const inputHeight = Number(heightInput.value);

  if (!inputWidth && !inputHeight) {
    return {
      width: originalWidthValue,
      height: originalHeightValue,
      explicit: false
    };
  }

  if (inputWidth && inputHeight) {
    return {
      width: Math.round(inputWidth),
      height: Math.round(inputHeight),
      explicit: true
    };
  }

  if (inputWidth) {
    return {
      width: Math.round(inputWidth),
      height: Math.round((originalHeightValue / originalWidthValue) * inputWidth),
      explicit: true
    };
  }

  return {
    width: Math.round((originalWidthValue / originalHeightValue) * inputHeight),
    height: Math.round(inputHeight),
    explicit: true
  };
}

function drawToCanvas(image, widthValue, heightValue, outputType) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas is not supported in this browser.");
  }

  canvas.width = widthValue;
  canvas.height = heightValue;

  if (outputType === "image/jpeg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, widthValue, heightValue);
  }

  context.drawImage(image, 0, 0, widthValue, heightValue);
  return canvas;
}

function canvasToBlob(canvas, fileType, qualityValue) {
  return new Promise(function (resolve, reject) {
    canvas.toBlob(
      function (blob) {
        if (blob) {
          resolve(blob);
          return;
        }

        reject(new Error("Canvas export failed."));
      },
      fileType,
      qualityValue
    );
  });
}

async function exportExact(canvas, outputType) {
  if (outputType === "image/png") {
    return canvasToBlob(canvas, outputType);
  }

  return canvasToBlob(canvas, outputType, 0.92);
}

async function exportWithQuality(canvas, outputType, targetBytes) {
  let low = 0.05;
  let high = 0.92;
  let bestUnderTarget = null;
  let bestClosest = await canvasToBlob(canvas, outputType, high);

  for (let index = 0; index < 10; index += 1) {
    const mid = (low + high) / 2;
    const blob = await canvasToBlob(canvas, outputType, mid);

    if (Math.abs(blob.size - targetBytes) < Math.abs(bestClosest.size - targetBytes)) {
      bestClosest = blob;
    }

    if (blob.size <= targetBytes) {
      bestUnderTarget = blob;
      low = mid;
    } else {
      high = mid;
    }
  }

  if (bestUnderTarget) {
    return {
      blob: bestUnderTarget,
      targetMet: true
    };
  }

  return {
    blob: bestClosest,
    targetMet: false
  };
}

async function createProcessedBlob(file) {
  const sourceInfo = await getImageInfo(file);
  const sourceImage = await loadImageFromDataUrl(sourceInfo.dataUrl);
  const outputType = getSelectedOutputType(file);
  const targetBytes = getTargetBytes();
  const dimensionPlan = getTargetDimensions(sourceInfo.width, sourceInfo.height);
  const explicitDimensions = dimensionPlan.explicit;

  let widthValue = dimensionPlan.width;
  let heightValue = dimensionPlan.height;
  let bestBlob = null;
  let targetMet = false;

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const canvas = drawToCanvas(sourceImage, widthValue, heightValue, outputType);
    let exportResult;

    if (!targetBytes) {
      exportResult = {
        blob: await exportExact(canvas, outputType),
        targetMet: true
      };
    } else if (outputType === "image/png") {
      exportResult = {
        blob: await exportExact(canvas, outputType),
        targetMet: false
      };
    } else {
      exportResult = await exportWithQuality(canvas, outputType, targetBytes);
    }

    bestBlob = exportResult.blob;
    targetMet = exportResult.targetMet || exportResult.blob.size <= targetBytes;

    if (targetMet) {
      break;
    }

    if (explicitDimensions || widthValue < 80 || heightValue < 80) {
      break;
    }

    const shrinkRatio = Math.max(0.68, Math.sqrt(targetBytes / exportResult.blob.size) * 0.94);
    widthValue = Math.max(80, Math.floor(widthValue * shrinkRatio));
    heightValue = Math.max(80, Math.floor(heightValue * shrinkRatio));
  }

  const processedInfo = await getImageInfo(bestBlob);

  return {
    blob: bestBlob,
    outputType: outputType,
    width: processedInfo.width,
    height: processedInfo.height,
    previewDataUrl: processedInfo.dataUrl,
    targetMet: targetMet
  };
}

function updateBatchUi() {
  if (!fileEntries.length) {
    batchSummary.textContent = "No images selected";
    batchNav.hidden = true;
    processAllBtn.hidden = true;
    downloadAllBtn.hidden = true;
    fileName.textContent = "No active image selected";
    resetOriginalPanel();
    resetProcessedPanel();
    return;
  }

  batchSummary.textContent = fileEntries.length + " image" + (fileEntries.length > 1 ? "s" : "") + " loaded";
  batchNav.hidden = false;
  processAllBtn.hidden = !allFilesSameType();
  downloadAllBtn.hidden = processedCount() === 0;
  slideIndicator.textContent = "File " + (activeIndex + 1) + " of " + fileEntries.length;
  prevFileBtn.disabled = activeIndex <= 0;
  nextFileBtn.disabled = activeIndex >= fileEntries.length - 1;
}

function renderActiveEntry() {
  const entry = getActiveEntry();

  updateBatchUi();

  if (!entry) {
    setStatus("Upload an image to see original details and preview.", false);
    return;
  }

  fileName.textContent = entry.file.name;
  originalPreview.src = entry.original.dataUrl;
  originalPreview.hidden = false;
  originalEmpty.hidden = true;
  originalTag.textContent = "Ready";
  originalName.textContent = entry.file.name;
  originalFormat.textContent = typeToLabel(entry.file.type || "image/jpeg");
  originalSize.textContent = formatBytes(entry.file.size);
  originalWidth.textContent = String(entry.original.width) + " px";
  originalHeight.textContent = String(entry.original.height) + " px";
  compareOriginalSize.textContent = formatBytes(entry.file.size);

  if (!entry.processed) {
    resetProcessedPanel();
    compareOriginalSize.textContent = formatBytes(entry.file.size);
    setStatus(
      "Viewing file " +
        (activeIndex + 1) +
        ": " +
        entry.file.name +
        " | " +
        typeToLabel(entry.file.type || "image/jpeg") +
        " | " +
        formatBytes(entry.file.size) +
        " | " +
        entry.original.width +
        " x " +
        entry.original.height +
        " px",
      false
    );
    return;
  }

  const processed = entry.processed;
  clearDownloadUrl();
  currentDownloadUrl = URL.createObjectURL(processed.blob);
  processedPreview.src = processed.previewDataUrl;
  processedPreview.hidden = false;
  processedEmpty.hidden = true;
  processedTag.textContent = processed.targetMet ? "Target hit" : "Closest result";
  processedName.textContent = processed.outputFileName;
  processedFormat.textContent = typeToLabel(processed.outputType);
  processedSize.textContent = formatBytes(processed.blob.size);
  processedWidth.textContent = String(processed.width) + " px";
  processedHeight.textContent = String(processed.height) + " px";
  updateComparePanel(entry.file.size, processed.blob.size, processed.outputType);
  download.href = currentDownloadUrl;
  download.download = processed.outputFileName;
  download.textContent = "Download " + processed.outputFileName;
  download.style.display = "inline-block";

  setStatus(processed.statusMessage, !processed.targetMet);
}

async function createEntry(file) {
  return {
    file: file,
    original: await getImageInfo(file),
    processed: null
  };
}

async function loadFiles(files) {
  const supportedFiles = Array.from(files)
    .filter(function (file) {
      return /^image\/(png|jpeg|webp)$/i.test(file.type);
    })
    .slice(0, MAX_FILES);

  if (!supportedFiles.length) {
    fileEntries = [];
    activeIndex = -1;
    renderActiveEntry();
    setStatus("No supported images found. Use JPG, JPEG, PNG, or WebP.", true);
    return;
  }

  fileEntries = [];

  for (const file of supportedFiles) {
    const entry = await createEntry(file);
    fileEntries.push(entry);
  }

  activeIndex = 0;
  renderActiveEntry();

  if (files.length > MAX_FILES) {
    setStatus("Loaded first 5 files only. The limit is 5 images at a time.", true);
    return;
  }

  setStatus("Loaded " + fileEntries.length + " image" + (fileEntries.length > 1 ? "s" : "") + ".", false);
}

async function processActiveImage() {
  const entry = getActiveEntry();

  if (!entry) {
    setStatus("Choose at least one image first.", true);
    return;
  }

  if (!getTargetBytes()) {
    setStatus("Enter a valid target size.", true);
    return;
  }

  compressBtn.disabled = true;
  setStatus("Processing " + entry.file.name + "...", false);

  try {
    const result = await createProcessedBlob(entry.file);
    const outputFileName = getOutputName(entry.file, result.outputType);
    const targetValueLabel = targetSize.value + " " + sizeUnit.value.toUpperCase();
    const savedPercent = (((entry.file.size - result.blob.size) / entry.file.size) * 100).toFixed(1);

    let statusMessage;

    if (result.targetMet) {
      statusMessage =
        "Output: " +
        outputFileName +
        " | " +
        typeToLabel(result.outputType) +
        " | " +
        formatBytes(result.blob.size) +
        " | " +
        result.width +
        " x " +
        result.height +
        " px | Target: " +
        targetValueLabel +
        " | Saved: " +
        savedPercent +
        "%";
    } else {
      const reasonText =
        result.outputType === "image/png"
          ? "PNG is not good for very small targets."
          : "This is the closest safe result for the selected target and dimensions.";

      statusMessage =
        "Output: " +
        outputFileName +
        " | " +
        typeToLabel(result.outputType) +
        " | " +
        formatBytes(result.blob.size) +
        " | " +
        result.width +
        " x " +
        result.height +
        " px. Target " +
        targetValueLabel +
        " was not reached. " +
        reasonText;
    }

    entry.processed = {
      blob: result.blob,
      outputType: result.outputType,
      width: result.width,
      height: result.height,
      previewDataUrl: result.previewDataUrl,
      targetMet: result.targetMet,
      outputFileName: outputFileName,
      statusMessage: statusMessage
    };

    renderActiveEntry();
  } catch (error) {
    setStatus("Processing failed for " + entry.file.name + ". Try another image or a larger target size.", true);
  } finally {
    compressBtn.disabled = false;
  }
}

async function processAllImages() {
  if (!fileEntries.length) {
    setStatus("Choose at least one image first.", true);
    return;
  }

  if (!allFilesSameType()) {
    setStatus("Process All is available only when all selected files have the same format.", true);
    return;
  }

  if (!getTargetBytes()) {
    setStatus("Enter a valid target size.", true);
    return;
  }

  compressBtn.disabled = true;
  processAllBtn.disabled = true;

  try {
    for (let index = 0; index < fileEntries.length; index += 1) {
      activeIndex = index;
      renderActiveEntry();
      setStatus("Processing file " + (index + 1) + " of " + fileEntries.length + ": " + fileEntries[index].file.name, false);

      const entry = fileEntries[index];
      const result = await createProcessedBlob(entry.file);
      const outputFileName = getOutputName(entry.file, result.outputType);
      const targetValueLabel = targetSize.value + " " + sizeUnit.value.toUpperCase();
      const savedPercent = (((entry.file.size - result.blob.size) / entry.file.size) * 100).toFixed(1);

      let statusMessage;

      if (result.targetMet) {
        statusMessage =
          "Output: " +
          outputFileName +
          " | " +
          typeToLabel(result.outputType) +
          " | " +
          formatBytes(result.blob.size) +
          " | " +
          result.width +
          " x " +
          result.height +
          " px | Target: " +
          targetValueLabel +
          " | Saved: " +
          savedPercent +
          "%";
      } else {
        const reasonText =
          result.outputType === "image/png"
            ? "PNG is not good for very small targets."
            : "This is the closest safe result for the selected target and dimensions.";

        statusMessage =
          "Output: " +
          outputFileName +
          " | " +
          typeToLabel(result.outputType) +
          " | " +
          formatBytes(result.blob.size) +
          " | " +
          result.width +
          " x " +
          result.height +
          " px. Target " +
          targetValueLabel +
          " was not reached. " +
          reasonText;
      }

      entry.processed = {
        blob: result.blob,
        outputType: result.outputType,
        width: result.width,
        height: result.height,
        previewDataUrl: result.previewDataUrl,
        targetMet: result.targetMet,
        outputFileName: outputFileName,
        statusMessage: statusMessage
      };
    }

    activeIndex = 0;
    renderActiveEntry();
    setStatus("Processed all " + fileEntries.length + " files with the current settings.", false);
  } catch (error) {
    setStatus("Batch processing failed. Try again or process files individually.", true);
  } finally {
    compressBtn.disabled = false;
    processAllBtn.disabled = false;
  }
}

function setDroppedFiles(files) {
  const dataTransfer = new DataTransfer();

  Array.from(files)
    .slice(0, MAX_FILES)
    .forEach(function (file) {
      dataTransfer.items.add(file);
    });

  uploadInput.files = dataTransfer.files;
}

async function downloadAllProcessedFiles() {
  const readyEntries = fileEntries.filter(function (entry) {
    return Boolean(entry.processed);
  });

  if (!readyEntries.length) {
    setStatus("Process at least one file before using Download All.", true);
    return;
  }

  if (typeof JSZip === "undefined") {
    setStatus("ZIP download is not available right now. Refresh and try again.", true);
    return;
  }

  downloadAllBtn.disabled = true;
  setStatus("Preparing ZIP download for " + readyEntries.length + " file" + (readyEntries.length > 1 ? "s" : "") + "...", false);

  try {
    const zip = new JSZip();

    readyEntries.forEach(function (entry) {
      zip.file(entry.processed.outputFileName, entry.processed.blob);
    });

    const zipBlob = await zip.generateAsync({ type: "blob" });
    const zipUrl = URL.createObjectURL(zipBlob);
    const link = document.createElement("a");

    link.href = zipUrl;
    link.download = "quickcompress-batch.zip";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(zipUrl);

    setStatus("ZIP download is ready with " + readyEntries.length + " processed file" + (readyEntries.length > 1 ? "s" : "") + ".", false);
  } catch (error) {
    setStatus("Could not create ZIP download. Try again.", true);
  } finally {
    downloadAllBtn.disabled = false;
  }
}

resetOriginalPanel();
resetProcessedPanel();
updateBatchUi();

uploadInput.addEventListener("change", function () {
  loadFiles(uploadInput.files).catch(function () {
    fileEntries = [];
    activeIndex = -1;
    renderActiveEntry();
    setStatus("These images could not be loaded. Try different files.", true);
  });
});

compressBtn.addEventListener("click", function () {
  processActiveImage().catch(function () {
    setStatus("Processing failed. Try another image or a larger target size.", true);
  });
});

processAllBtn.addEventListener("click", function () {
  processAllImages().catch(function () {
    setStatus("Batch processing failed. Try again or process files individually.", true);
  });
});

downloadAllBtn.addEventListener("click", function () {
  downloadAllProcessedFiles().catch(function () {
    setStatus("Could not create ZIP download. Try again.", true);
  });
});

prevFileBtn.addEventListener("click", function () {
  if (activeIndex > 0) {
    activeIndex -= 1;
    renderActiveEntry();
  }
});

nextFileBtn.addEventListener("click", function () {
  if (activeIndex < fileEntries.length - 1) {
    activeIndex += 1;
    renderActiveEntry();
  }
});

["dragenter", "dragover"].forEach(function (eventName) {
  dropZone.addEventListener(eventName, function (event) {
    event.preventDefault();
    dropZone.classList.add("drag-active");
  });
});

["dragleave", "drop"].forEach(function (eventName) {
  dropZone.addEventListener(eventName, function (event) {
    event.preventDefault();
    dropZone.classList.remove("drag-active");
  });
});

dropZone.addEventListener("drop", function (event) {
  const files = event.dataTransfer ? event.dataTransfer.files : null;

  if (!files || !files.length) {
    return;
  }

  setDroppedFiles(files);
  loadFiles(files).catch(function () {
    fileEntries = [];
    activeIndex = -1;
    renderActiveEntry();
    setStatus("These images could not be loaded. Try different files.", true);
  });
});

window.addEventListener("beforeunload", function () {
  clearDownloadUrl();
});
