import { MessageCircle, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';

const STORE_WHATSAPP = '254726075180';
const STORE_PHONE = '+254726075180';

interface ProductEnquiryButtonsProps {
  productName: string;
  productUrl: string;
  size?: string | null;
  className?: string;
}

export function buildEnquiryLink(opts: {
  productName: string;
  productUrl: string;
  size?: string | null;
}) {
  const lines = [
    "Hello Patrichia Store,",
    '',
    `I'm interested in *${opts.productName}*.`,
    opts.size ? `Size: ${opts.size}` : null,
    '',
    `View product: ${opts.productUrl}`,
  ].filter((line): line is string => line !== null);

  return `https://wa.me/${STORE_WHATSAPP}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function ProductEnquiryButtons({
  productName,
  productUrl,
  size,
  className = '',
}: ProductEnquiryButtonsProps) {
  const waLink = buildEnquiryLink({ productName, productUrl, size });

  return (
    <div className={`flex gap-2 ${className}`}>
      <Button asChild variant="outline" size="sm" className="flex-1 gap-2">
        <a href={waLink} target="_blank" rel="noopener noreferrer" aria-label={`Enquire about ${productName} on WhatsApp`}>
          <MessageCircle className="h-4 w-4" />
          WhatsApp
        </a>
      </Button>
      <Button asChild variant="outline" size="sm" className="flex-1 gap-2">
        <a href={`tel:${STORE_PHONE}`} aria-label={`Call the store about ${productName}`}>
          <Phone className="h-4 w-4" />
          Call
        </a>
      </Button>
    </div>
  );
}
