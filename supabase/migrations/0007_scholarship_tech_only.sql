-- 0007_scholarship_tech_only.sql
-- Update the Comprehensive Scholarship copy to focus purely on Technology, Programming, Design, AI, and Robotics.

update public.scholarship_programs
set
  tagline_ar = 'برنامج تكنولوجي متكامل من سن 10 إلى 23 سنة: برمجة + تصميم + ذكاء اصطناعي + روبوتات',
  description_ar = 'برنامج عملي طويل المدى في التكنولوجيا الحديثة: أساسيات الحاسب، البرمجة، تطوير الويب، التصميم الإبداعي، الذكاء الاصطناعي، والإلكترونيات والروبوتات، مع متابعة مستمرة وشهادات من الأكاديمية.',
  summary_ar = 'هتتعلم كمبيوتر وبرمجة وتصميم ويب وجرافيك وذكاء اصطناعي وروبوتات في برنامج تكنولوجي واحد، بمصاريف 7000 ج.م تتقسط على 3 أو 4 أقساط، وتاخد عضوية ذهبية في الأكاديمية.'
where slug = 'comprehensive';

delete from public.scholarship_items
where program_id = (select id from public.scholarship_programs where slug = 'comprehensive')
  and name_ar = 'اللغة الإنجليزية';
