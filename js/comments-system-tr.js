/**
 * Comments - client side, backed by the Cloudflare Worker.
 *
 * Same file as js/comments-system.js except getBlogSlug(): Turkish pages that
 * load this one drop the "TR" from the slug, so they share a thread with their
 * English sibling. Keep the two in step when changing anything else.
 */

(function() {
  'use strict';

  const API_BASE_URL = 'https://comment-handler.baha-erdogann.workers.dev';

  // Visitor-facing text follows the page language. German uses "du" and Turkish
  // "siz", the same as the articles around it.
  const STRINGS = {
    en: {
      loading: 'Loading comments…',
      loadFailed: 'Comments could not be loaded right now. Please refresh the page to try again.',
      empty: 'No comments yet. Be the first to write one.',
      submitting: 'Sending…',
      submitted: 'Your comment has been sent. Thank you!',
      submitFailed: 'Your comment could not be sent. Please try again.',
      name: 'Your name needs to be between 2 and 100 characters.',
      email: 'Please enter a valid email address.',
      message: 'Your comment needs to be between 10 and 5000 characters.',
      isNew: 'new',
      locale: 'en-GB'
    },
    de: {
      loading: 'Kommentare werden geladen…',
      loadFailed: 'Die Kommentare konnten gerade nicht geladen werden. Lade die Seite neu, um es noch einmal zu versuchen.',
      empty: 'Noch keine Kommentare. Schreib den ersten.',
      submitting: 'Wird gesendet…',
      submitted: 'Dein Kommentar wurde gesendet. Danke!',
      submitFailed: 'Dein Kommentar konnte nicht gesendet werden. Bitte versuch es noch einmal.',
      name: 'Dein Name muss zwischen 2 und 100 Zeichen lang sein.',
      email: 'Bitte gib eine gültige E-Mail-Adresse ein.',
      message: 'Dein Kommentar muss zwischen 10 und 5000 Zeichen lang sein.',
      isNew: 'neu',
      locale: 'de-DE'
    },
    tr: {
      loading: 'Yorumlar yükleniyor…',
      loadFailed: 'Yorumlar şu anda yüklenemiyor. Tekrar denemek için sayfayı yenileyin.',
      empty: 'Henüz yorum yok. İlk yorumu siz yazın.',
      submitting: 'Gönderiliyor…',
      submitted: 'Yorumunuz gönderildi. Teşekkürler!',
      submitFailed: 'Yorumunuz gönderilemedi. Lütfen tekrar deneyin.',
      name: 'İsim 2 ile 100 karakter arasında olmalı.',
      email: 'Lütfen geçerli bir e-posta adresi girin.',
      message: 'Yorum 10 ile 5000 karakter arasında olmalı.',
      isNew: 'yeni',
      locale: 'tr-TR'
    }
  };

  const LANG = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
  const T = STRINGS[LANG] || STRINGS.en;

  // Get current blog slug from URL
  function getBlogSlug() {
    const pathname = window.location.pathname;
    const filename = pathname.split('/').pop();
    return filename.replace('.html', '').replace('TR', '').replace('DE', '');
  }

  function initCommentsSystem() {
    const commentForm = document.getElementById('comment-form');
    const commentsContainer = document.getElementById('comments-container');

    if (!commentForm || !commentsContainer) {
      console.warn('Comments system elements not found on this page');
      return;
    }

    commentsContainer.setAttribute('aria-live', 'polite');
    loadComments();
    commentForm.addEventListener('submit', handleCommentSubmission);
  }

  function statusLine(text) {
    return `<p class="comments-status">${escapeHtml(text)}</p>`;
  }

  async function loadComments() {
    const slug = getBlogSlug();
    const container = document.getElementById('comments-container');

    try {
      container.innerHTML = statusLine(T.loading);

      const response = await fetch(`${API_BASE_URL}/comments/${slug}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      displayComments(data.comments || []);

    } catch (error) {
      console.error('Failed to load comments:', error);
      container.innerHTML = `<div class="alert alert-warning"><p>${escapeHtml(T.loadFailed)}</p></div>`;
    }
  }

  function commentMarkup(comment, isNew) {
    const flag = isNew ? ` <span class="comment__new">${escapeHtml(T.isNew)}</span>` : '';
    return `<article class="comment${isNew ? ' comment--new' : ''}" data-comment-id="${escapeAttr(comment.id)}">` +
      `<div class="comment__head">` +
        `<h4 class="comment__name">${escapeHtml(comment.name)}${flag}</h4>` +
        `<time class="comment__date" datetime="${escapeAttr(comment.date)}">${escapeHtml(formatDate(comment.date))}</time>` +
      `</div>` +
      `<p class="comment__message">${escapeHtml(comment.message)}</p>` +
    `</article>`;
  }

  function displayComments(comments) {
    const container = document.getElementById('comments-container');

    if (!comments || comments.length === 0) {
      container.innerHTML = statusLine(T.empty);
      return;
    }

    container.innerHTML = comments.map((c) => commentMarkup(c, false)).join('');
  }

  async function handleCommentSubmission(event) {
    event.preventDefault();

    const form = event.target;
    const submitButton = form.querySelector('button[type="submit"]');
    const successAlert = document.getElementById('comment-success');
    const errorAlert = document.getElementById('comment-error');

    const formData = {
      name: document.getElementById('comment-name').value.trim(),
      email: document.getElementById('comment-email').value.trim(),
      message: document.getElementById('comment-text').value.trim(),
      slug: getBlogSlug(),
    };

    if (!validateForm(formData, errorAlert)) {
      return;
    }

    hideAlert(successAlert);
    hideAlert(errorAlert);

    const originalButtonText = submitButton.textContent;
    submitButton.disabled = true;
    submitButton.textContent = T.submitting;

    try {
      const response = await fetch(`${API_BASE_URL}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const result = await response.json();

      if (!response.ok) {
        // The Worker's errors are written for visitors and already localised
        // (validation, rate limit, spam check), so they are shown as sent.
        // Only a failure without one falls back to the generic message.
        throw Object.assign(new Error(result.error || `HTTP ${response.status}`), { forVisitor: Boolean(result.error) });
      }

      showAlert(successAlert, result.message || T.submitted);
      form.reset();

      if (result.comment) {
        addCommentToDisplay(result.comment);
      }

    } catch (error) {
      console.error('Comment submission error:', error);
      showAlert(errorAlert, error.forVisitor ? error.message : T.submitFailed);

    } finally {
      submitButton.disabled = false;
      submitButton.textContent = originalButtonText;
    }
  }

  function validateForm(data, errorAlert) {
    if (data.name.length < 2 || data.name.length > 100) {
      showAlert(errorAlert, T.name);
      return false;
    }

    if (!isValidEmail(data.email)) {
      showAlert(errorAlert, T.email);
      return false;
    }

    if (data.message.length < 10 || data.message.length > 5000) {
      showAlert(errorAlert, T.message);
      return false;
    }

    return true;
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  /** Optimistic UI: the new comment goes on top of the thread straight away. */
  function addCommentToDisplay(comment) {
    const container = document.getElementById('comments-container');

    // Drop the "no comments yet" line (or a load error) before adding.
    if (!container.querySelector('.comment')) {
      container.innerHTML = '';
    }

    container.insertAdjacentHTML('afterbegin', commentMarkup(comment, true));

    const added = container.querySelector('.comment--new');
    if (added) {
      added.scrollIntoView({ block: 'nearest' });
    }
  }

  /** Escape HTML to prevent XSS */
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  }

  /**
   * escapeHtml() is a text-node escaper and leaves quotes intact, so it must not
   * be used inside an attribute. This one is safe there.
   */
  function escapeAttr(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** The Worker returns ISO 8601; formatting belongs on the client. */
  function formatDate(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return iso || '';
    return d.toLocaleDateString(T.locale, {
      year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }

  function showAlert(element, message) {
    if (!element) return;
    element.textContent = message;
    element.classList.remove('d-none');
  }

  function hideAlert(element) {
    if (!element) return;
    element.classList.add('d-none');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCommentsSystem);
  } else {
    initCommentsSystem();
  }

})();
