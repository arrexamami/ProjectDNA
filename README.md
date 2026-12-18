# ProjectDNA

<div align="center">

**Discover the DNA Behind Every Software Project**

[![Python](https://img.shields.io/badge/Python-3.12+-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Flask](https://img.shields.io/badge/Flask-3.x-000000?logo=flask&logoColor=white)](https://flask.palletsprojects.com/)
[![SQLite](https://img.shields.io/badge/SQLite-3-003B57?logo=sqlite&logoColor=white)](https://sqlite.org/)
[![License](https://img.shields.io/badge/License-MIT-8057ff)](LICENSE)

</div>

## نمای محصول

**ProjectDNA** یک پلتفرم هوشمند برای تحلیل پروژه‌های نرم‌افزاری است که با مطالعه ایمن و استاتیک یک مخزن، ساختار آن را در قالب شاخص‌های قابل فهم و قابل مقایسه آشکار می‌کند.

<p align="center">
  <img src="docs/projectdna-dashboard.png" alt="ProjectDNA dark dashboard" width="100%">
</p>

### آنچه ProjectDNA کشف می‌کند

- **DNA Fingerprint**: شناسنامه فنی پروژه و ترکیب فناوری‌های آن
- **Language Intelligence**: تشخیص زبان‌ها و سهم هر زبان در مخزن
- **Architecture Map**: نمایش تعاملی ساختار پوشه‌ها و اجزای پروژه
- **Code Quality**: امتیاز کیفیت، فایل‌های بزرگ و یادداشت‌های TODO
- **Security Inspector**: شناسایی نمونه‌های احتمالی محرمانه با تحلیل دفاعی و ایستا
- **Dependency Analysis**: استخراج وابستگی‌های npm و pip
- **Health Report**: امتیاز سلامت شفاف، ترکیبی و قابل ردیابی
- **Development Roadmap**: پیشنهادهای اولویت‌بندی‌شده برای تکامل پروژه
- **History & Comparison**: ذخیره‌سازی تحلیل‌ها و مقایسه چند پروژه
- **JSON & PDF Reports**: خروجی قابل دانلود برای گزارش‌گیری

### منابع واردکردنی

ProjectDNA مخزن را از طریق **فایل ZIP** یا آدرس یک مخزن عمومی **GitHub** دریافت می‌کند. فایل‌های واردشده اجرا نمی‌شوند؛ استخراج و تحلیل به صورت ایستا انجام می‌شود.

## ویژگی‌های رابط کاربری

- تم دارک حرفه‌ای با زمینه‌های سرمه‌ای، بنفش و آبی‌برقی
- پشتیبانی کامل فارسی با راست‌چین و چپ‌چین انگلیسی
- داشبورد واکنش‌گرا برای موبایل، تبلت و دسکتاپ
- کارت‌های شاخص، نمودارها و نقشه معماری تعاملی
- جستجوی پروژه و ناوبری سریع بین همه بخش‌ها

## تکنولوژی‌ها

| لایه | فناوری |
|---|---|
| Frontend | HTML5، CSS3، Vanilla JavaScript |
| Backend | Python، Flask |
| Database | SQLite، SQLAlchemy |
| Visualization | Chart.js، D3.js |
| Testing | Pytest |
| Integration | GitHub REST API |
| Reports | JSON، PDF |

## اجرا روی دستگاه

```bash
git clone https://github.com/arrexamami/ProjectDNA.git
cd ProjectDNA

python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

python app.py
```

سپس به نشانی `http://localhost:5000` مراجعه کنید.

## تست‌ها

```bash
source .venv/bin/activate
pytest -q
```

## API اصلی

| متد | مسیر | کاربرد |
|---|---|---|
| `GET` | `/api/projects` | فهرست پروژه‌های تحلیل‌شده |
| `GET` | `/api/projects/<id>` | دریافت جزئیات و تحلیل پروژه |
| `POST` | `/api/import/zip` | وارد کردن فایل ZIP |
| `POST` | `/api/import/github` | وارد کردن مخزن عمومی GitHub |
| `GET` | `/api/projects/<id>/report?format=json` | خروجی JSON |
| `GET` | `/api/projects/<id>/report?format=pdf` | خروجی PDF |
| `GET` | `/api/projects/compare?ids=1,2` | مقایسه پروژه‌ها |
| `POST` | `/api/assistant` | پرسش از دستیار تحلیلی |

برای افزایش محدودیت درخواست‌های GitHub می‌توانید متغیر محیطی `GITHUB_TOKEN` را تنظیم کنید.

## امنیت و حریم داده

- کد پروژه‌های واردشده هرگز اجرا نمی‌شود.
- ZIPهای دارای مسیرهای خطرناک یا traversal پذیرفته نمی‌شوند.
- پوشه‌های موقت پس از پایان تحلیل حذف می‌شوند.
- تحلیل محرمانگی‌ها با امضاهای دفاعی انجام می‌شود و اعتبار واقعی یک کلید را تأیید نمی‌کند.
- حجم فایل‌های بارگذاری‌شده محدود است.

---

## English Overview

**ProjectDNA** is an intelligent repository analysis platform that turns source repositories into clear technical insights. It detects languages, dependencies, architecture patterns, code-quality indicators, potential security issues, health scores, and recommended development priorities.

The platform supports public GitHub imports and ZIP uploads, persists analyses in SQLite, provides interactive visualization, and exports professional JSON and PDF reports. Uploaded code is analyzed statically and is never executed.

## License

MIT License
