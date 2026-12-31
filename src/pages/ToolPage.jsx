import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Play,
  XCircle,
  Trash2,
  Plus,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { getToolByStudioAndSlug, getCanonicalToolUrl, TOOLS_BY_SLUG } from '../config/tools';
import { SITE_CONFIG } from '../config/site';
import { useApp } from '../context/AppContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { process } from '../services/processor';
import { readImageDimensions, isHeicFile } from '../utils/image';
import { formatBytes, isAbortError } from '../utils/format';
import { ToolIcon } from '../components/Icon';
import { UploadDropzone } from '../components/UploadDropzone';
import { ResultPanel } from '../components/ResultPanel';
import { ToolShell } from '../templates/ToolShell';
import { StandardControls } from '../components/workspaces/StandardControls';
import { NotFoundPage } from './NotFoundPage';

const CropWorkspace = lazy(() => import('../components/workspaces/CropWorkspace').then((m) => ({ default: m.CropWorkspace })));
const RotateWorkspace = lazy(() => import('../components/workspaces/RotateWorkspace').then((m) => ({ default: m.RotateWorkspace })));
const EnhanceWorkspace = lazy(() => import('../components/workspaces/EnhanceWorkspace').then((m) => ({ default: m.EnhanceWorkspace })));
const BgRemoveWorkspace = lazy(() => import('../components/workspaces/BgRemoveWorkspace').then((m) => ({ default: m.BgRemoveWorkspace })));
const BrushInpaintWorkspace = lazy(() => import('../components/workspaces/BrushInpaintWorkspace').then((m) => ({ default: m.BrushInpaintWorkspace })));
const PdfWorkspace = lazy(() => import('../components/workspaces/PdfWorkspace').then((m) => ({ default: m.PdfWorkspace })));
const PassportWorkspace = lazy(() => import('../components/workspaces/PassportWorkspace').then((m) => ({ default: m.PassportWorkspace })));
const SocialWorkspace = lazy(() => import('../components/workspaces/SocialWorkspace').then((m) => ({ default: m.SocialWorkspace })));
// Developer & Text Studio lazy workspaces
const StandardTextWorkspace = lazy(() => import('../components/workspaces/dev/StandardTextWorkspace').then((m) => ({ default: m.StandardTextWorkspace })));
const JsonFormatterWorkspace = lazy(() => import('../components/workspaces/dev/JsonFormatterWorkspace').then((m) => ({ default: m.JsonFormatterWorkspace })));
const JwtWorkspace = lazy(() => import('../components/workspaces/dev/DevSpecialWorkspaces').then((m) => ({ default: m.JwtWorkspace })));
const UuidWorkspace = lazy(() => import('../components/workspaces/dev/DevSpecialWorkspaces').then((m) => ({ default: m.UuidWorkspace })));
const PasswordWorkspace = lazy(() => import('../components/workspaces/dev/DevSpecialWorkspaces').then((m) => ({ default: m.PasswordWorkspace })));
const HashWorkspace = lazy(() => import('../components/workspaces/dev/DevSpecialWorkspaces').then((m) => ({ default: m.HashWorkspace })));
const RegexWorkspace = lazy(() => import('../components/workspaces/dev/DevSpecialWorkspaces').then((m) => ({ default: m.RegexWorkspace })));
const TimestampWorkspace = lazy(() => import('../components/workspaces/dev/DevSpecialWorkspaces').then((m) => ({ default: m.TimestampWorkspace })));
const QrWorkspace = lazy(() => import('../components/workspaces/dev/DevSpecialWorkspaces').then((m) => ({ default: m.QrWorkspace })));
const ColorWorkspace = lazy(() => import('../components/workspaces/dev/DevSpecialWorkspaces').then((m) => ({ default: m.ColorWorkspace })));
const TextCounterWorkspace = lazy(() => import('../components/workspaces/text/TextSpecialWorkspaces').then((m) => ({ default: m.TextCounterWorkspace })));
const DiffWorkspace = lazy(() => import('../components/workspaces/text/TextSpecialWorkspaces').then((m) => ({ default: m.DiffWorkspace })));
const LoremWorkspace = lazy(() => import('../components/workspaces/text/TextSpecialWorkspaces').then((m) => ({ default: m.LoremWorkspace })));
const KeywordsWorkspace = lazy(() => import('../components/workspaces/text/TextSpecialWorkspaces').then((m) => ({ default: m.KeywordsWorkspace })));
const ReadingTimeWorkspace = lazy(() => import('../components/workspaces/text/TextSpecialWorkspaces').then((m) => ({ default: m.ReadingTimeWorkspace })));
const MarkdownWorkspace = lazy(() => import('../components/workspaces/text/TextSpecialWorkspaces').then((m) => ({ default: m.MarkdownWorkspace })));
// Business Studio lazy workspaces
const DocumentBuilderWorkspace = lazy(() => import('../components/workspaces/business/DocumentBuilderWorkspace').then((m) => ({ default: m.DocumentBuilderWorkspace })));
const GstWorkspace = lazy(() => import('../components/workspaces/business/BusinessCalculators').then((m) => ({ default: m.GstWorkspace })));
const MarginWorkspace = lazy(() => import('../components/workspaces/business/BusinessCalculators').then((m) => ({ default: m.MarginWorkspace })));
const DiscountWorkspace = lazy(() => import('../components/workspaces/business/BusinessCalculators').then((m) => ({ default: m.DiscountWorkspace })));
const PercentageWorkspace = lazy(() => import('../components/workspaces/business/BusinessCalculators').then((m) => ({ default: m.PercentageWorkspace })));
const EmiWorkspace = lazy(() => import('../components/workspaces/business/BusinessCalculators').then((m) => ({ default: m.EmiWorkspace })));
const SalaryWorkspace = lazy(() => import('../components/workspaces/business/BusinessCalculators').then((m) => ({ default: m.SalaryWorkspace })));
const AgeWorkspace = lazy(() => import('../components/workspaces/business/BusinessCalculators').then((m) => ({ default: m.AgeWorkspace })));
const DateDiffWorkspace = lazy(() => import('../components/workspaces/business/BusinessCalculators').then((m) => ({ default: m.DateDiffWorkspace })));
const TimeZoneWorkspace = lazy(() => import('../components/workspaces/business/BusinessCalculators').then((m) => ({ default: m.TimeZoneWorkspace })));
const CurrencyWorkspace = lazy(() => import('../components/workspaces/business/BusinessTools').then((m) => ({ default: m.CurrencyWorkspace })));
const UpiQrWorkspace = lazy(() => import('../components/workspaces/business/BusinessTools').then((m) => ({ default: m.UpiQrWorkspace })));
const BusinessCardWorkspace = lazy(() => import('../components/workspaces/business/BusinessTools').then((m) => ({ default: m.BusinessCardWorkspace })));
const BarcodeWorkspace = lazy(() => import('../components/workspaces/business/BusinessTools').then((m) => ({ default: m.BarcodeWorkspace })));
const ExpenseWorkspace = lazy(() => import('../components/workspaces/business/BusinessTools').then((m) => ({ default: m.ExpenseWorkspace })));
// PDF Studio lazy workspaces
const PdfMergeWorkspace = lazy(() => import('../components/workspaces/pdf/PdfMergeWorkspace').then((m) => ({ default: m.PdfMergeWorkspace })));
const PdfSharedWorkspace = lazy(() => import('../components/workspaces/pdf/PdfSharedWorkspace').then((m) => ({ default: m.PdfSharedWorkspace })));
const WordToPdfWorkspace = lazy(() => import('../components/workspaces/pdf/PdfSpecialWorkspaces').then((m) => ({ default: m.WordToPdfWorkspace })));
const SignPdfWorkspace = lazy(() => import('../components/workspaces/pdf/PdfSpecialWorkspaces').then((m) => ({ default: m.SignPdfWorkspace })));
const PdfEditorWorkspace = lazy(() => import('../components/workspaces/pdf/PdfSpecialWorkspaces').then((m) => ({ default: m.PdfEditorWorkspace })));
// SEO Studio lazy workspaces
const MetaTitleWorkspace = lazy(() => import('../components/workspaces/seo/SeoGenerators').then((m) => ({ default: m.MetaTitleWorkspace })));
const MetaDescWorkspace = lazy(() => import('../components/workspaces/seo/SeoGenerators').then((m) => ({ default: m.MetaDescWorkspace })));
const SerpPreviewWorkspace = lazy(() => import('../components/workspaces/seo/SeoGenerators').then((m) => ({ default: m.SerpPreviewWorkspace })));
const MetaTagWorkspace = lazy(() => import('../components/workspaces/seo/SeoGenerators').then((m) => ({ default: m.MetaTagWorkspace })));
const RobotsWorkspace = lazy(() => import('../components/workspaces/seo/SeoGenerators').then((m) => ({ default: m.RobotsWorkspace })));
const SitemapWorkspace = lazy(() => import('../components/workspaces/seo/SeoGenerators').then((m) => ({ default: m.SitemapWorkspace })));
const SchemaWorkspace = lazy(() => import('../components/workspaces/seo/SeoGenerators').then((m) => ({ default: m.SchemaWorkspace })));
const OpenGraphWorkspace = lazy(() => import('../components/workspaces/seo/SeoGenerators').then((m) => ({ default: m.OpenGraphWorkspace })));
const UtmWorkspace = lazy(() => import('../components/workspaces/seo/SeoGenerators').then((m) => ({ default: m.UtmWorkspace })));
const FaviconWorkspace = lazy(() => import('../components/workspaces/seo/SeoGenerators').then((m) => ({ default: m.FaviconWorkspace })));
const CanonicalWorkspace = lazy(() => import('../components/workspaces/seo/SeoAnalysisAndNetwork').then((m) => ({ default: m.CanonicalWorkspace })));
const BrokenLinksWorkspace = lazy(() => import('../components/workspaces/seo/SeoAnalysisAndNetwork').then((m) => ({ default: m.BrokenLinksWorkspace })));
const SeoAuditWorkspace = lazy(() => import('../components/workspaces/seo/SeoAnalysisAndNetwork').then((m) => ({ default: m.SeoAuditWorkspace })));
const DnsLookupWorkspace = lazy(() => import('../components/workspaces/seo/SeoAnalysisAndNetwork').then((m) => ({ default: m.DnsLookupWorkspace })));
const IpLookupWorkspace = lazy(() => import('../components/workspaces/seo/SeoAnalysisAndNetwork').then((m) => ({ default: m.IpLookupWorkspace })));
const NeedsBackendWorkspace = lazy(() => import('../components/workspaces/seo/SeoAnalysisAndNetwork').then((m) => ({ default: m.NeedsBackendWorkspace })));
// AI Studio lazy workspaces
const AiTextWorkspace = lazy(() => import('../components/workspaces/ai/AiTextWorkspace').then((m) => ({ default: m.AiTextWorkspace })));
const ResumeBuilderWorkspace = lazy(() => import('../components/workspaces/ai/ResumeBuilderWorkspace').then((m) => ({ default: m.ResumeBuilderWorkspace })));
const AiImageWorkspace = lazy(() => import('../components/workspaces/ai/AiImageAndAudioWorkspaces').then((m) => ({ default: m.AiImageWorkspace })));
const AiBackgroundWorkspace = lazy(() => import('../components/workspaces/ai/AiImageAndAudioWorkspaces').then((m) => ({ default: m.AiBackgroundWorkspace })));
const WhisperWorkspace = lazy(() => import('../components/workspaces/ai/AiImageAndAudioWorkspaces').then((m) => ({ default: m.WhisperWorkspace })));
const TtsWorkspace = lazy(() => import('../components/workspaces/ai/AiImageAndAudioWorkspaces').then((m) => ({ default: m.TtsWorkspace })));
// Creator Studio lazy workspaces
const VideoCompressorWorkspace = lazy(() => import('../components/workspaces/creator/CreatorMediaWorkspaces').then((m) => ({ default: m.VideoCompressorWorkspace })));
const VideoToGifWorkspace = lazy(() => import('../components/workspaces/creator/CreatorMediaWorkspaces').then((m) => ({ default: m.VideoToGifWorkspace })));
const GifCompressorWorkspace = lazy(() => import('../components/workspaces/creator/CreatorMediaWorkspaces').then((m) => ({ default: m.GifCompressorWorkspace })));
const AudioConverterWorkspace = lazy(() => import('../components/workspaces/creator/CreatorMediaWorkspaces').then((m) => ({ default: m.AudioConverterWorkspace })));
const AudioTrimmerWorkspace = lazy(() => import('../components/workspaces/creator/CreatorMediaWorkspaces').then((m) => ({ default: m.AudioTrimmerWorkspace })));
const VideoToMp3Workspace = lazy(() => import('../components/workspaces/creator/CreatorMediaWorkspaces').then((m) => ({ default: m.VideoToMp3Workspace })));
const SubtitleGeneratorWorkspace = lazy(() => import('../components/workspaces/creator/CreatorMediaWorkspaces').then((m) => ({ default: m.SubtitleGeneratorWorkspace })));
const YtThumbnailResizerWorkspace = lazy(() => import('../components/workspaces/creator/CreatorImageAndAiWorkspaces').then((m) => ({ default: m.YtThumbnailResizerWorkspace })));
const YtThumbnailDownloaderWorkspace = lazy(() => import('../components/workspaces/creator/CreatorImageAndAiWorkspaces').then((m) => ({ default: m.YtThumbnailDownloaderWorkspace })));
const IgGridMakerWorkspace = lazy(() => import('../components/workspaces/creator/CreatorImageAndAiWorkspaces').then((m) => ({ default: m.IgGridMakerWorkspace })));
const CreatorAiWorkspace = lazy(() => import('../components/workspaces/creator/CreatorImageAndAiWorkspaces').then((m) => ({ default: m.CreatorAiWorkspace })));

export function LegacyToolRedirect() {
  const { slug } = useParams();
  const tool = TOOLS_BY_SLUG[slug];
  if (tool) {
    return <Navigate to={getCanonicalToolUrl(tool)} replace />;
  }
  return <Navigate to="/image-tools" replace />;
}

export function ToolPage({ studioId }) {
  const { slug } = useParams();
  const match = getToolByStudioAndSlug(studioId, slug);
  const tool = match?.tool || null;

  useDocumentMeta(
    tool ? tool.metaTitle : `Not Found — ${SITE_CONFIG.name}`,
    tool ? tool.metaDescription : ''
  );

  if (!match) return <NotFoundPage />;
  // Enforce one canonical URL for shared tools
  if (!match.isCanonical) {
    return <Navigate to={getCanonicalToolUrl(tool)} replace />;
  }

  const isCustomWorkspace =
    tool.studio === 'developer-tools' ||
    tool.studio === 'text-tools' ||
    tool.studio === 'business-tools' ||
    tool.studio === 'pdf-tools' ||
    tool.studio === 'seo-tools' ||
    tool.studio === 'ai-tools' ||
    tool.studio === 'creator-tools';

  const renderCustomWorkspace = () => {
    switch (tool.workspace) {
      case 'dev-json-format': return <JsonFormatterWorkspace key={tool.id} tool={tool} />;
      case 'dev-jwt': return <JwtWorkspace key={tool.id} tool={tool} />;
      case 'dev-uuid': return <UuidWorkspace key={tool.id} tool={tool} />;
      case 'dev-password': return <PasswordWorkspace key={tool.id} tool={tool} />;
      case 'dev-hash': return <HashWorkspace key={tool.id} tool={tool} />;
      case 'dev-regex': return <RegexWorkspace key={tool.id} tool={tool} />;
      case 'dev-timestamp': return <TimestampWorkspace key={tool.id} tool={tool} />;
      case 'dev-qr': return <QrWorkspace key={tool.id} tool={tool} />;
      case 'dev-color': return <ColorWorkspace key={tool.id} tool={tool} />;
      case 'text-counter': return <TextCounterWorkspace key={tool.id} tool={tool} />;
      case 'text-diff': return <DiffWorkspace key={tool.id} tool={tool} />;
      case 'text-lorem': return <LoremWorkspace key={tool.id} tool={tool} />;
      case 'text-keywords': return <KeywordsWorkspace key={tool.id} tool={tool} />;
      case 'text-reading-time': return <ReadingTimeWorkspace key={tool.id} tool={tool} />;
      case 'text-md-html': return <MarkdownWorkspace key={tool.id} tool={tool} />;
      case 'biz-document': return <DocumentBuilderWorkspace key={tool.id} tool={tool} />;
      case 'biz-gst': return <GstWorkspace key={tool.id} tool={tool} />;
      case 'biz-margin': return <MarginWorkspace key={tool.id} tool={tool} />;
      case 'biz-discount': return <DiscountWorkspace key={tool.id} tool={tool} />;
      case 'biz-percentage': return <PercentageWorkspace key={tool.id} tool={tool} />;
      case 'biz-emi': return <EmiWorkspace key={tool.id} tool={tool} />;
      case 'biz-salary': return <SalaryWorkspace key={tool.id} tool={tool} />;
      case 'biz-age': return <AgeWorkspace key={tool.id} tool={tool} />;
      case 'biz-date-diff': return <DateDiffWorkspace key={tool.id} tool={tool} />;
      case 'biz-timezone': return <TimeZoneWorkspace key={tool.id} tool={tool} />;
      case 'biz-currency': return <CurrencyWorkspace key={tool.id} tool={tool} />;
      case 'biz-upi-qr': return <UpiQrWorkspace key={tool.id} tool={tool} />;
      case 'biz-card': return <BusinessCardWorkspace key={tool.id} tool={tool} />;
      case 'biz-barcode': return <BarcodeWorkspace key={tool.id} tool={tool} />;
      case 'biz-expense': return <ExpenseWorkspace key={tool.id} tool={tool} />;
      case 'pdf-merge': return <PdfMergeWorkspace key={tool.id} tool={tool} />;
      case 'pdf-shared': return <PdfSharedWorkspace key={tool.id} tool={tool} />;
      case 'pdf-word': return <WordToPdfWorkspace key={tool.id} tool={tool} />;
      case 'pdf-sign': return <SignPdfWorkspace key={tool.id} tool={tool} />;
      case 'pdf-editor': return <PdfEditorWorkspace key={tool.id} tool={tool} />;
      case 'seo-meta-title': return <MetaTitleWorkspace key={tool.id} tool={tool} />;
      case 'seo-meta-desc': return <MetaDescWorkspace key={tool.id} tool={tool} />;
      case 'seo-serp': return <SerpPreviewWorkspace key={tool.id} tool={tool} />;
      case 'seo-meta-tags': return <MetaTagWorkspace key={tool.id} tool={tool} />;
      case 'seo-robots': return <RobotsWorkspace key={tool.id} tool={tool} />;
      case 'seo-sitemap': return <SitemapWorkspace key={tool.id} tool={tool} />;
      case 'seo-schema': return <SchemaWorkspace key={tool.id} tool={tool} />;
      case 'seo-og': return <OpenGraphWorkspace key={tool.id} tool={tool} />;
      case 'seo-utm': return <UtmWorkspace key={tool.id} tool={tool} />;
      case 'seo-favicon': return <FaviconWorkspace key={tool.id} tool={tool} />;
      case 'seo-canonical': return <CanonicalWorkspace key={tool.id} tool={tool} />;
      case 'seo-links': return <BrokenLinksWorkspace key={tool.id} tool={tool} />;
      case 'seo-audit': return <SeoAuditWorkspace key={tool.id} tool={tool} />;
      case 'seo-dns': return <DnsLookupWorkspace key={tool.id} tool={tool} />;
      case 'seo-ip': return <IpLookupWorkspace key={tool.id} tool={tool} />;
      case 'seo-needs-backend': return <NeedsBackendWorkspace key={tool.id} tool={tool} />;
      case 'ai-text': return <AiTextWorkspace key={tool.id} tool={tool} />;
      case 'ai-resume': return <ResumeBuilderWorkspace key={tool.id} tool={tool} />;
      case 'ai-image': return <AiImageWorkspace key={tool.id} tool={tool} />;
      case 'ai-bg': return <AiBackgroundWorkspace key={tool.id} tool={tool} />;
      case 'ai-whisper': return <WhisperWorkspace key={tool.id} tool={tool} />;
      case 'ai-tts': return <TtsWorkspace key={tool.id} tool={tool} />;
      case 'creator-video-compress': return <VideoCompressorWorkspace key={tool.id} tool={tool} />;
      case 'creator-video-gif': return <VideoToGifWorkspace key={tool.id} tool={tool} />;
      case 'creator-gif-compress': return <GifCompressorWorkspace key={tool.id} tool={tool} />;
      case 'creator-audio-convert': return <AudioConverterWorkspace key={tool.id} tool={tool} />;
      case 'creator-audio-trim': return <AudioTrimmerWorkspace key={tool.id} tool={tool} />;
      case 'creator-video-mp3': return <VideoToMp3Workspace key={tool.id} tool={tool} />;
      case 'creator-subtitles': return <SubtitleGeneratorWorkspace key={tool.id} tool={tool} />;
      case 'creator-yt-resize': return <YtThumbnailResizerWorkspace key={tool.id} tool={tool} />;
      case 'creator-yt-download': return <YtThumbnailDownloaderWorkspace key={tool.id} tool={tool} />;
      case 'creator-ig-grid': return <IgGridMakerWorkspace key={tool.id} tool={tool} />;
      case 'creator-ai': return <CreatorAiWorkspace key={tool.id} tool={tool} />;
      default: return <StandardTextWorkspace key={tool.id} tool={tool} />;
    }
  };

  return (
    <ToolShell tool={tool} activeStudioId={studioId}>
      {isCustomWorkspace ? (
        <Suspense
          fallback={
            <div className="stage-card" style={{ padding: 40, textAlign: 'center' }}>
              <Loader2 size={24} className="spin" style={{ margin: '0 auto 10px' }} />
              <p>Loading workspace…</p>
            </div>
          }
        >
          {renderCustomWorkspace()}
        </Suspense>
      ) : (
        <FileToolWorkspace key={tool.id} tool={tool} />
      )}
    </ToolShell>
  );
}

function FileToolWorkspace({ tool }) {
  const { consumeHandoffFiles } = useApp();
  const [files, setFiles] = useState([]);
  const [fileUrls, setFileUrls] = useState([]);
  const [metas, setMetas] = useState([]);
  const [options, setOptions] = useState({ ...tool.defaultOptions });
  const [status, setStatus] = useState('empty'); // empty | ready | processing | success | error
  const [progress, setProgress] = useState({ percent: 0, message: '', loaded: 0, total: 0 });
  const [perFileStatus, setPerFileStatus] = useState({});
  const [results, setResults] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');

  const abortRef = useRef(null);
  const urlsRef = useRef([]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      urlsRef.current.forEach((u) => {
        if (u) URL.revokeObjectURL(u);
      });
    };
  }, []);

  const loadIncomingFiles = useCallback(async (incoming, append = false) => {
    if (!incoming?.length) return;
    setErrorMsg('');
    setResults([]);
    setPerFileStatus({});

    const nextFiles = append ? [...files, ...incoming] : incoming;
    const newUrls = incoming.map((f) => (isHeicFile(f) ? null : URL.createObjectURL(f)));
    const nextUrls = append ? [...fileUrls, ...newUrls] : newUrls;

    if (!append) {
      urlsRef.current.forEach((u) => u && URL.revokeObjectURL(u));
    }
    urlsRef.current = nextUrls;

    const newMetas = await Promise.all(
      incoming.map(async (f) => {
        try {
          return await readImageDimensions(f);
        } catch (err) {
          return { width: null, height: null, error: err.message };
        }
      })
    );

    const nextMetas = append ? [...metas, ...newMetas] : newMetas;
    const firstError = nextMetas.find((m) => m?.error);
    if (firstError && nextFiles.length === 1) {
      setErrorMsg(firstError.error);
      setFiles([]);
      setFileUrls([]);
      setMetas([]);
      setStatus('error');
      return;
    }

    setFiles(nextFiles);
    setFileUrls(nextUrls);
    setMetas(nextMetas);
    setStatus('ready');

    if (tool.id === 'image-resizer' && nextMetas[0]?.width && !append) {
      setOptions((prev) => ({
        ...prev,
        width: nextMetas[0].width,
        height: nextMetas[0].height,
      }));
    }
  }, [files, fileUrls, metas, tool.id]);

  useEffect(() => {
    const incoming = consumeHandoffFiles();
    if (incoming.length > 0) {
      loadIncomingFiles(tool.multiple ? incoming : [incoming[0]]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleReset = () => {
    abortRef.current?.abort();
    urlsRef.current.forEach((u) => u && URL.revokeObjectURL(u));
    urlsRef.current = [];
    setFiles([]);
    setFileUrls([]);
    setMetas([]);
    setResults([]);
    setErrorMsg('');
    setPerFileStatus({});
    setProgress({ percent: 0, message: '', loaded: 0, total: 0 });
    setOptions({ ...tool.defaultOptions });
    setStatus('empty');
  };

  const handleRemoveFile = (idx) => {
    const url = fileUrls[idx];
    if (url) URL.revokeObjectURL(url);
    const nf = files.filter((_, i) => i !== idx);
    const nu = fileUrls.filter((_, i) => i !== idx);
    const nm = metas.filter((_, i) => i !== idx);
    urlsRef.current = nu;
    setFiles(nf);
    setFileUrls(nu);
    setMetas(nm);
    if (!nf.length) setStatus('empty');
  };

  const handleReorder = (from, to) => {
    if (to < 0 || to >= files.length) return;
    const swap = (arr) => {
      const copy = [...arr];
      const [item] = copy.splice(from, 1);
      copy.splice(to, 0, item);
      return copy;
    };
    const nu = swap(fileUrls);
    urlsRef.current = nu;
    setFiles(swap(files));
    setFileUrls(nu);
    setMetas(swap(metas));
  };

  const handleProcess = async (overrideOptions) => {
    if (!files.length) return;
    setErrorMsg('');
    setStatus('processing');
    setProgress({ percent: 0, message: 'Starting…', loaded: 0, total: 0 });
    setPerFileStatus({});

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const out = await process(
        tool.id,
        files,
        overrideOptions || options,
        (p) => {
          setProgress((prev) => ({ ...prev, ...p }));
          if (typeof p.fileIndex === 'number' && p.fileStatus) {
            setPerFileStatus((prev) => ({
              ...prev,
              [p.fileIndex]: { status: p.fileStatus, error: p.error || null },
            }));
          }
        },
        controller.signal
      );

      setResults(out);
      const anyOk = out.some((r) => r.ok);
      if (!anyOk && out[0]?.error) {
        setErrorMsg(out[0].error);
        setStatus('error');
      } else {
        setStatus('success');
      }
    } catch (err) {
      if (isAbortError(err)) {
        setStatus('ready');
        setProgress({ percent: 0, message: 'Cancelled.', loaded: 0, total: 0 });
        return;
      }
      setErrorMsg(err?.message || 'Processing failed. Try another image or smaller dimensions.');
      setStatus('error');
    }
  };

  const primaryFile = files[0] || null;
  const primaryUrl = fileUrls[0] || null;
  const primaryMeta = metas[0] || null;
  const isBusy = status === 'processing';

  const renderProgress = () => (
    <div className="progress-box" role="status" aria-live="polite">
      <div className="progress-head">
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Loader2 size={16} className="spin" aria-hidden="true" />
          {progress.message || 'Processing…'}
        </span>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
          {progress.percent || 0}%
        </span>
      </div>
      <div className="progress-track">
        <div
          className="progress-fill"
          style={{ width: `${Math.max(3, progress.percent || 0)}%` }}
        />
      </div>
      {progress.total > 0 && (
        <span className="control-hint">
          {formatBytes(progress.loaded)} / {formatBytes(progress.total)}
        </span>
      )}
      <button
        type="button"
        className="btn btn-danger btn-sm"
        onClick={() => abortRef.current?.abort()}
      >
        <XCircle size={15} /> Cancel
      </button>
    </div>
  );

  const renderActiveWorkspace = () => {
    if (tool.workspace === 'bg-remove') {
      return (
        <BgRemoveWorkspace
          file={primaryFile}
          imageUrl={primaryUrl}
          options={options}
          setOptions={setOptions}
          onReset={handleReset}
        />
      );
    }

    if (status === 'processing') {
      return (
        <div className="stage-card" style={{ padding: 28, maxWidth: 680, margin: '0 auto' }}>
          {renderProgress()}
          {tool.multiple && files.length > 1 && (
            <div className="batch-list" style={{ padding: '16px 0 0' }}>
              {files.map((f, i) => {
                const st = perFileStatus[i]?.status;
                return (
                  <div key={`${f.name}-${i}`} className="batch-item">
                    <div className="batch-meta">
                      <div className="batch-name">{f.name}</div>
                      <div className="batch-sub">
                        {st === 'done'
                          ? 'Done'
                          : st === 'error'
                          ? perFileStatus[i]?.error || 'Error'
                          : st === 'processing'
                          ? 'Processing…'
                          : 'Waiting'}
                      </div>
                    </div>
                    {st === 'done' && <CheckCircle2 size={18} color="var(--success)" />}
                    {st === 'error' && <AlertCircle size={18} color="var(--danger)" />}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    if (tool.workspace === 'crop') {
      return (
        <CropWorkspace
          imageUrl={primaryUrl}
          meta={primaryMeta}
          options={options}
          setOptions={setOptions}
          onProcess={handleProcess}
          busy={isBusy}
        />
      );
    }

    if (tool.workspace === 'rotate') {
      return (
        <RotateWorkspace
          imageUrl={primaryUrl}
          options={options}
          setOptions={setOptions}
          onProcess={handleProcess}
          busy={isBusy}
        />
      );
    }

    if (tool.workspace === 'enhance') {
      return (
        <EnhanceWorkspace
          file={primaryFile}
          options={options}
          setOptions={setOptions}
          onProcess={handleProcess}
          busy={isBusy}
        />
      );
    }

    if (tool.workspace === 'inpaint' || tool.workspace === 'restore' || tool.workspace === 'watermark') {
      return (
        <BrushInpaintWorkspace
          tool={tool}
          imageUrl={primaryUrl}
          meta={primaryMeta}
          options={options}
          setOptions={setOptions}
          onProcess={handleProcess}
          busy={isBusy}
        />
      );
    }

    if (tool.workspace === 'pdf') {
      return (
        <PdfWorkspace
          files={files}
          thumbUrls={fileUrls}
          onReorder={handleReorder}
          onRemove={handleRemoveFile}
          onAddMore={(more) => loadIncomingFiles(more, true)}
          options={options}
          setOptions={setOptions}
          onProcess={handleProcess}
          busy={isBusy}
        />
      );
    }

    if (tool.workspace === 'passport') {
      return (
        <PassportWorkspace
          file={primaryFile}
          options={options}
          setOptions={setOptions}
          onProcess={handleProcess}
          busy={isBusy}
        />
      );
    }

    if (tool.workspace === 'social') {
      return (
        <SocialWorkspace
          imageUrl={primaryUrl}
          options={options}
          setOptions={setOptions}
          onProcess={handleProcess}
          busy={isBusy}
        />
      );
    }

    return (
      <div className="workspace-grid">
        <div className="stage-card">
          <div className="stage-toolbar">
            <div className="stage-file-meta">
              {files.length === 1 ? (
                <>
                  <strong>{primaryFile.name}</strong>
                  {primaryMeta?.width && primaryMeta?.height && (
                    <span>{primaryMeta.width} × {primaryMeta.height}px</span>
                  )}
                  <span>{formatBytes(primaryFile.size)}</span>
                </>
              ) : (
                <span><strong>{files.length}</strong> files selected</span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {tool.multiple && (
                <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <Plus size={15} /> Add more
                  <input
                    type="file"
                    accept={tool.accept}
                    multiple
                    className="sr-only"
                    onChange={(e) => {
                      if (e.target.files?.length) loadIncomingFiles(Array.from(e.target.files), true);
                      e.target.value = '';
                    }}
                  />
                </label>
              )}
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleReset}>
                Clear
              </button>
            </div>
          </div>

          {files.length === 1 ? (
            <div className="stage-canvas-area checkerboard">
              {primaryUrl ? (
                <img src={primaryUrl} alt={primaryFile.name} className="stage-img" />
              ) : (
                <div style={{ textAlign: 'center', padding: 32 }}>
                  <ToolIcon name={tool.icon} size={40} />
                  <p style={{ marginTop: 10, fontSize: 14 }}>
                    Preview will appear after HEIC decoding completes.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="batch-list">
              {files.map((f, idx) => (
                <div key={`${f.name}-${idx}`} className="batch-item">
                  {fileUrls[idx] && <img src={fileUrls[idx]} alt={f.name} className="batch-thumb" />}
                  <div className="batch-meta">
                    <div className="batch-name">{f.name}</div>
                    <div className="batch-sub">
                      {metas[idx]?.width ? `${metas[idx].width} × ${metas[idx].height}px · ` : ''}
                      {formatBytes(f.size)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 38, height: 38 }}
                    onClick={() => handleRemoveFile(idx)}
                    aria-label={`Remove ${f.name}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <aside className="controls-panel">
          <StandardControls
            tool={tool}
            options={options}
            setOptions={setOptions}
            primaryMeta={primaryMeta}
          />
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            disabled={isBusy}
            onClick={() => handleProcess(options)}
          >
            <Play size={17} />
            {files.length > 1 ? `Process ${files.length} files` : 'Process Image'}
          </button>
        </aside>
      </div>
    );
  };

  return (
    <>
      {errorMsg && status === 'error' && (
        <div className="alert alert-danger" role="alert" style={{ marginBottom: 16 }}>
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div style={{ flex: 1 }}>
            <strong>Something went wrong: </strong>
            {errorMsg}
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={files.length ? () => setStatus('ready') : handleReset}
          >
            {files.length ? 'Back to editor' : 'Try another file'}
          </button>
        </div>
      )}

      {status === 'empty' && (
        <div style={{ maxWidth: 760, margin: '0 auto' }}>
          <UploadDropzone
            accept={tool.accept}
            acceptLabel={tool.acceptLabel}
            multiple={tool.multiple}
            title={`Drop ${tool.multiple ? 'images' : 'an image'} for ${tool.name}`}
            onFiles={(incoming) => loadIncomingFiles(incoming)}
          />
          {tool.limitation && (
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 12, textAlign: 'center' }}>
              Note: {tool.limitation}
            </p>
          )}
        </div>
      )}

      {(status === 'ready' || status === 'processing' || (status === 'error' && files.length > 0)) && (
        <Suspense
          fallback={
            <div className="stage-card" style={{ padding: 40, textAlign: 'center' }}>
              <Loader2 size={24} className="spin" style={{ margin: '0 auto 10px' }} />
              <p>Loading workspace…</p>
            </div>
          }
        >
          {renderActiveWorkspace()}
        </Suspense>
      )}

      {status === 'success' && (
        <ResultPanel
          tool={tool}
          results={results}
          beforeUrl={primaryUrl}
          onReset={handleReset}
        />
      )}
    </>
  );
}
