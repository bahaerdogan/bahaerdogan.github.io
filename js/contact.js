// Contact Form Handler - Using Cloudflare Workers Backend
document.addEventListener('DOMContentLoaded', function() {
    // Worker URL (same as comments system)
    const API_BASE_URL = 'https://comment-handler.baha-erdogann.workers.dev';
    
    // Visitor-facing text follows the page language (German "du", Turkish "siz").
    const TEXT = {
        en: {
            name: 'Name must be between 2 and 100 characters.',
            email: 'Please enter a valid email address.',
            subject: 'Subject must be between 2 and 200 characters.',
            message: 'Message must be between 10 and 5000 characters.',
            sending: 'Sending...',
            sent: 'Your message has been sent. Thank you!',
            rate: 'Too many messages in a short time. Please try again later.',
            failed: 'Your message could not be sent. Please try again later.',
        },
        tr: {
            name: 'Ad 2 ile 100 karakter arasında olmalı.',
            email: 'Geçerli bir e-posta adresi girin.',
            subject: 'Konu 2 ile 200 karakter arasında olmalı.',
            message: 'Mesaj 10 ile 5000 karakter arasında olmalı.',
            sending: 'Gönderiliyor...',
            sent: 'Mesajınız gönderildi. Teşekkürler!',
            rate: 'Kısa sürede çok fazla mesaj gönderildi. Lütfen daha sonra tekrar deneyin.',
            failed: 'Mesajınız gönderilemedi. Lütfen daha sonra tekrar deneyin.',
        },
        de: {
            name: 'Dein Name muss zwischen 2 und 100 Zeichen lang sein.',
            email: 'Bitte gib eine gültige E-Mail-Adresse ein.',
            subject: 'Der Betreff muss zwischen 2 und 200 Zeichen lang sein.',
            message: 'Deine Nachricht muss zwischen 10 und 5000 Zeichen lang sein.',
            sending: 'Wird gesendet...',
            sent: 'Deine Nachricht wurde gesendet. Danke!',
            rate: 'Zu viele Nachrichten in kurzer Zeit. Bitte versuche es später erneut.',
            failed: 'Deine Nachricht konnte nicht gesendet werden. Bitte versuche es später erneut.',
        },
    };
    const t = TEXT[(document.documentElement.lang || 'en').slice(0, 2).toLowerCase()] || TEXT.en;

    // Get the form element
    const form = document.getElementById('contact-form');
    const sendMessageDiv = document.getElementById('sendmessage');
    const errorMessageDiv = document.getElementById('errormessage');
    
    if (form) {
        // Add submit event listener to the form
        form.addEventListener('submit', async function(event) {
            // Prevent the default form submission
            event.preventDefault();
            
            // Hide any previous messages
            sendMessageDiv.classList.add('d-none');
            errorMessageDiv.classList.add('d-none');
            
            // Get form data
            const formData = {
                name: document.getElementById('name').value.trim(),
                email: document.getElementById('email').value.trim(),
                subject: document.getElementById('subject').value.trim(),
                message: document.getElementById('message').value.trim()
            };
            
            // Client-side validation
            if (formData.name.length < 2 || formData.name.length > 100) {
                errorMessageDiv.textContent = t.name;
                errorMessageDiv.classList.remove('d-none');
                return;
            }
            
            const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailPattern.test(formData.email)) {
                errorMessageDiv.textContent = t.email;
                errorMessageDiv.classList.remove('d-none');
                return;
            }
            
            if (formData.subject.length < 2 || formData.subject.length > 200) {
                errorMessageDiv.textContent = t.subject;
                errorMessageDiv.classList.remove('d-none');
                return;
            }
            
            if (formData.message.length < 10 || formData.message.length > 5000) {
                errorMessageDiv.textContent = t.message;
                errorMessageDiv.classList.remove('d-none');
                return;
            }
            
            // Disable submit button to prevent double submission
            const submitButton = form.querySelector('button[type="submit"]');
            const originalButtonText = submitButton.textContent;
            submitButton.disabled = true;
            submitButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="icon icon-spin"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg> ${t.sending}`;
            
            try {
                const response = await fetch(`${API_BASE_URL}/contact`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(formData),
                });
                
                if (!response.ok) {
                    throw Object.assign(new Error(`HTTP ${response.status}`), { rateLimited: response.status === 429 });
                }
                
                sendMessageDiv.textContent = t.sent;
                sendMessageDiv.classList.remove('d-none');
                form.reset();
                
                // Scroll to success message
                sendMessageDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                
            } catch (error) {
                console.error('Contact form error:', error);
                errorMessageDiv.textContent = error.rateLimited ? t.rate : t.failed;
                errorMessageDiv.classList.remove('d-none');
                
            } finally {
                // Re-enable submit button
                submitButton.disabled = false;
                submitButton.textContent = originalButtonText;
            }
        });
    }
}); 