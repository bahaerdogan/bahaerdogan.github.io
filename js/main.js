(function ($) {
	"use strict";
	var nav = $('#mainNav');
	if (!nav.length) nav = $('nav').first();
	var navHeight = nav.outerHeight() || 70;
	var calmMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	// Keep the address bar clean (/ and /#section) when served over HTTP(S),
	// while using relative index.html links in markup so file:// and subdirectory
	// previews work natively without broken root links.
	if ((window.location.protocol === 'http:' || window.location.protocol === 'https:') && /\/index\.html$/i.test(window.location.pathname)) {
		try {
			window.history.replaceState(null, '', window.location.pathname.replace(/\/index\.html$/i, '/') + window.location.search + window.location.hash);
		} catch (e) {}
	}
	if (window.location.protocol === 'file:') {
		$('a[href="/"], a[href^="/#"]').each(function () {
			var h = $(this).attr('href');
			if (h === '/') $(this).attr('href', 'index.html');
			else if (h && h.indexOf('/#') === 0) $(this).attr('href', 'index.html' + h.slice(1));
		});
	}
	
	// Navbar toggle handler with improved functionality
	$('.navbar-toggler').on('click', function() {
		if (!$('#mainNav').hasClass('navbar-reduce')) {
			$('#mainNav').addClass('navbar-reduce');
		}
	});

	// The preloader was removed: it was an opaque full-screen overlay that only
	// faded on window.load, so the page stayed blank until every stylesheet,
	// script and image had finished — and stayed blank forever if JS failed.

	// Back to top button with smooth animation
	$(window).scroll(function() {
		if ($(this).scrollTop() > 100) {
			$('.back-to-top').fadeIn('slow');
		} else {
			$('.back-to-top').fadeOut('slow');
		}
	});

	$('.back-to-top').click(function (e) {
		e.preventDefault();
		window.scrollTo({ top: 0, behavior: calmMotion ? 'auto' : 'smooth' });
	});

	// In-page links scroll natively (scroll-behavior and scroll-padding-top in
	// style.css), which also keeps #about in the address bar. The open phone menu
	// is the exception: it pushes the page down, so it has to close before the
	// target's position is right.
	$('.js-scroll').on('click', function (e) {
		var menu = $('#navbarDefault');
		if (!menu.hasClass('show')) return;
		var href = $(this).attr('href') || '';
		var target = href.length > 1 && href.charAt(0) === '#' && document.getElementById(href.slice(1));
		if (target) {
			e.preventDefault();
			menu.one('hidden.bs.collapse', function () {
				target.scrollIntoView();
				window.history.replaceState(null, '', href);
			});
		}
		menu.collapse('hide');
	});

	// Only initialize scrollspy on pages whose navbar has in-page section anchors
	// (index.html). On blog pages, scrollspy has 0 targets and its _clear()
	// strips the .active class from the Blog nav item and Language dropdown.
	const hasInPageNav = $('#mainNav a.nav-link[href^="#"]:not([href="#"])').length > 0;
	if (hasInPageNav && $.fn && $.fn.scrollspy) {
		try {
			$('body').scrollspy({
				target: '#mainNav',
				offset: 90 // just past scroll-padding-top, so the clicked section is the active one
			});
		} catch (e) {
			console.warn('Scrollspy initialization failed:', e);
		}
	}

	// Improved navbar animation
	$(window).trigger('scroll');
	$(window).on('scroll', function () {
		var pixels = 50;
		var scroll = $(window).scrollTop();

		if (scroll > pixels) {
			$('#mainNav').addClass('navbar-reduce').removeClass('navbar-trans');
		} else {
			$('#mainNav').addClass('navbar-trans').removeClass('navbar-reduce');
		}
	});

	// Handle window resize events
	let resizeTimer;
	$(window).on('resize', function() {
		clearTimeout(resizeTimer);
		resizeTimer = setTimeout(function() {
			navHeight = nav.outerHeight() || 70;
			if (hasInPageNav && $.fn && $.fn.scrollspy && $('body').data('bs.scrollspy')) {
				$('body').scrollspy('refresh');
			}
		}, 250);
	});

	// Cookie Consent System
	const CookieConsent = {
		STORAGE_KEY: 'cookie-consent',
		
		init() {
			this.setupGoogleConsentMode();
			this.checkExistingConsent();
			this.createConsentBanner();
		},
		
		setupGoogleConsentMode() {
			// `consent default` is issued by the inline snippet in <head>, before
			// gtag's `config` call. It cannot be done here: this file is deferred,
			// so it runs after the page_view has already been sent, and a default
			// arriving that late is ignored. Only the shim is guaranteed here.
			window.dataLayer = window.dataLayer || [];
			if (typeof window.gtag !== 'function') {
				window.gtag = function () { window.dataLayer.push(arguments); };
			}
		},
		
		checkExistingConsent() {
			const consent = this.storedConsent();
			if (consent) {
				this.updateConsent(consent.analytics);
				return;
			}
			// Show banner if no consent found
			setTimeout(() => this.showBanner(), 1000);
		},
		
		/** The saved choice, or null when there is none or it cannot be read. */
		storedConsent() {
			try {
				return JSON.parse(localStorage.getItem(this.STORAGE_KEY));
			} catch (e) {
				return null;
			}
		},
		
		createConsentBanner() {
			const languages = {
				en: {
					message: 'I use Google Analytics to see which articles get read. It sets no cookies unless you accept.',
					accept: 'Accept All',
					reject: 'Reject All', 
					settings: 'Settings',
					necessary: 'Necessary',
					analytics: 'Analytics',
					save: 'Save Preferences',
					close: 'Close',
					title: 'Cookie Settings',
					necessaryDesc: 'Required for basic site functionality',
					analyticsDesc: 'Shows me which articles get read'
				},
				tr: {
					message: 'Hangi yazıların okunduğunu görmek için Google Analytics kullanıyorum. Siz kabul etmeden çerez yazılmaz.',
					accept: 'Tümünü Kabul Et',
					reject: 'Tümünü Reddet',
					settings: 'Ayarlar', 
					necessary: 'Gerekli',
					analytics: 'Analitik',
					save: 'Tercihleri Kaydet',
					close: 'Kapat',
					title: 'Çerez Ayarları',
					necessaryDesc: 'Sitenin temel işlevleri için gereklidir',
					analyticsDesc: 'Hangi yazıların okunduğunu gösterir'
				},
				de: {
					message: 'Ich nutze Google Analytics, um zu sehen, welche Artikel gelesen werden. Ohne deine Zustimmung werden keine Cookies gesetzt.',
					accept: 'Alle akzeptieren',
					reject: 'Alle ablehnen',
					settings: 'Einstellungen',
					necessary: 'Notwendig', 
					analytics: 'Analytik',
					save: 'Einstellungen speichern',
					close: 'Schließen',
					title: 'Cookie-Einstellungen',
					necessaryDesc: 'Für die grundlegenden Funktionen der Website erforderlich',
					analyticsDesc: 'Zeigt mir, welche Artikel gelesen werden'
				}
			};
			
			const currentLang = this.detectLanguage();
			const lang = languages[currentLang] || languages.en;
			
			const bannerHTML = `
				<div id="cookie-banner" class="cookie-banner" style="display: none;">
					<div class="cookie-content">
						<p>${lang.message}</p>
						<div class="cookie-buttons">
							<button class="cookie-btn accept" data-cookie-action="acceptAll">${lang.accept}</button>
							<button class="cookie-btn reject" data-cookie-action="rejectAll">${lang.reject}</button>
							<button class="cookie-btn settings" data-cookie-action="showSettings">${lang.settings}</button>
						</div>
					</div>
				</div>
				
				<div id="cookie-settings" class="cookie-modal" style="display: none;" role="dialog" aria-modal="true" aria-labelledby="cookie-settings-title">
					<div class="cookie-modal-content">
						<div class="cookie-modal-header">
							<h3 id="cookie-settings-title">${lang.title}</h3>
							<button class="cookie-close" data-cookie-action="hideSettings" aria-label="${lang.close}">&times;</button>
						</div>
						<div class="cookie-modal-body">
							<div class="cookie-category">
								<label><input type="checkbox" checked disabled> ${lang.necessary}</label>
								<small>${lang.necessaryDesc}</small>
							</div>
							<div class="cookie-category">
								<label><input type="checkbox" id="analytics-consent"> ${lang.analytics}</label>
								<small>${lang.analyticsDesc}</small>
							</div>
						</div>
						<div class="cookie-modal-footer">
							<button class="cookie-btn accept" data-cookie-action="savePreferences">${lang.save}</button>
						</div>
					</div>
				</div>
			`;
			
			document.body.insertAdjacentHTML('beforeend', bannerHTML);
			// Bound here, not with onclick="" attributes: the page's Content-Security-Policy
			// blocks inline event handlers, which left every button dead and analytics
			// consent permanently denied.
			['cookie-banner', 'cookie-settings'].forEach((id) => {
				document.getElementById(id).addEventListener('click', (event) => {
					const button = event.target.closest('[data-cookie-action]');
					if (button) this[button.dataset.cookieAction]();
				});
			});
			document.addEventListener('click', (event) => {
				if (event.target.closest('[data-cookie-settings]')) this.showSettings();
			});
			document.addEventListener('keydown', (event) => {
				if (event.key === 'Escape') this.hideSettings();
			});
		},
		
		detectLanguage() {
			// Read from the page's own lang attribute. Matching "TR.html" or
			// "DE.html" in the path missed every page named xxx-tr.html or
			// xxx-de.html (and any URL served without .html), which then showed
			// the English banner.
			const lang = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
			return ['en', 'tr', 'de'].includes(lang) ? lang : 'en';
		},
		
		showBanner() {
			const banner = document.getElementById('cookie-banner');
			if (banner) banner.style.display = 'block';
		},
		
		hideBanner() {
			const banner = document.getElementById('cookie-banner');
			if (banner) banner.style.display = 'none';
		},
		
		showSettings() {
			const modal = document.getElementById('cookie-settings');
			if (!modal) return;
			const box = document.getElementById('analytics-consent');
			const consent = this.storedConsent();
			box.checked = Boolean(consent && consent.analytics);
			this.openedFrom = document.activeElement;
			modal.style.display = 'flex';
			box.focus();
		},
		
		hideSettings() {
			const modal = document.getElementById('cookie-settings');
			if (!modal || modal.style.display === 'none') return;
			modal.style.display = 'none';
			if (this.openedFrom) this.openedFrom.focus();
		},
		
		acceptAll() {
			this.saveConsent(true);
			this.updateConsent(true);
			this.hideBanner();
		},
		
		rejectAll() {
			this.saveConsent(false);
			this.updateConsent(false);
			this.hideBanner();
		},
		
		savePreferences() {
			const analyticsConsent = document.getElementById('analytics-consent').checked;
			this.saveConsent(analyticsConsent);
			this.updateConsent(analyticsConsent);
			this.hideSettings();
			this.hideBanner();
		},
		
		saveConsent(analytics) {
			const consent = {
				analytics: analytics,
				timestamp: new Date().toISOString()
			};
			try {
				localStorage.setItem(this.STORAGE_KEY, JSON.stringify(consent));
			} catch (e) { /* storage blocked: the choice lasts for this page */ }
			if (!analytics) this.clearAnalyticsCookies();
		},
		
		/** Withdrawing consent also removes what was written while it was given. */
		clearAnalyticsCookies() {
			const domain = window.location.hostname.replace(/^www\./, '');
			document.cookie.split(';').map((c) => c.split('=')[0].trim())
				.filter((name) => /^_ga/.test(name))
				.forEach((name) => {
					document.cookie = `${name}=; Max-Age=0; path=/`;
					document.cookie = `${name}=; Max-Age=0; path=/; domain=.${domain}`;
				});
		},
		
		updateConsent(analytics) {
			if (typeof gtag !== 'function') return;
			// `consent update` is all that is needed: gtag replays the hit it was
			// already holding. Re-running `config` here used to send a *second*
			// page_view — once when consent was granted, and again on every
			// subsequent page load for a returning visitor who had accepted.
			// Advertising storage stays denied: the dialog only asks about analytics.
			gtag('consent', 'update', { analytics_storage: analytics ? 'granted' : 'denied' });
		},
		
	};
	
	// Make CookieConsent globally available
	window.CookieConsent = CookieConsent;

	// EmailJS removed - now using Cloudflare Workers for comments and contact form

	// Blog search lives in the generated js/blog-search*.min.js, which carries the
	// real post index and binds the form itself. The version that used to live here
	// shadowed it with a hardcoded two-entry list, so most searches found nothing.

	// Initialize all components
	document.addEventListener('DOMContentLoaded', () => {
		CookieConsent.init();
	});

})(jQuery);