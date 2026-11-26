import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MiniWebsiteRenderer, type WebsiteSection, type WebsiteTheme } from '../../components/MiniWebsiteRenderer';
import { apiFetch } from '../../lib/api';

interface LiveSiteResponse {
  reseller: {
    agency_name: string;
    slug: string;
    white_label_enabled: number;
    footer_text?: string;
  };
  website: {
    id: string;
    business_name: string;
    theme_config: WebsiteTheme;
    seo_title?: string;
    custom_footer?: string;
    sections: WebsiteSection[];
  };
}

export function ClientMiniSitePage() {
  const { resellerSlug, siteSlug } = useParams();
  const [data, setData] = useState<LiveSiteResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!resellerSlug || !siteSlug) return;
    apiFetch<LiveSiteResponse>(`/api/public/mini-site/${resellerSlug}/${siteSlug}`)
      .then((res) => {
        setData(res);
        if (res.website.seo_title) document.title = res.website.seo_title;
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Mini website not found'));
  }, [resellerSlug, siteSlug]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] p-6">
        <div className="max-w-md text-center rounded-2xl border border-[#E5E1D8] bg-white p-8">
          <h1 className="font-bold text-lg text-[#111315]">Website Not Published</h1>
          <p className="text-sm text-[#525866] mt-2">{error}</p>
          <Link to={`/r/${resellerSlug || ''}`} className="inline-block mt-4 text-sm font-semibold text-[#0F4C3A] underline">
            Back to Agency
          </Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-sm text-[#525866]">Loading mini website...</div>;
  }

  return (
    <MiniWebsiteRenderer
      websiteId={data.website.id}
      businessName={data.website.business_name}
      theme={data.website.theme_config}
      sections={data.website.sections}
      customFooter={data.website.custom_footer}
      resellerBrand={data.reseller}
      previewMode="desktop"
      isLive
    />
  );
}
