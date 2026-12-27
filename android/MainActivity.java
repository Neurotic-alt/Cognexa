package app.cognexaai.study.mobile;

import android.app.Activity;
import android.webkit.*;
import java.util.ArrayList;
import android.content.*;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.util.Locale;

public final class MainActivity extends Activity {
  private static final int INK=0xff314639, PAPER=0xfff8f5ed, WHITE=0xfffffdf8;
  private final Handler handler=new Handler(Looper.getMainLooper());
  private LinearLayout page;
  private TextView clock;
  private Button play;
  private long end, remaining=1500000L;
  private int dp(int v){return Math.round(v*getResources().getDisplayMetrics().density);}
  private GradientDrawable shape(int color){
    GradientDrawable d=new GradientDrawable();
    d.setColor(color); d.setCornerRadius(dp(18)); return d;
  }
  private TextView label(String text,int size,boolean bold){
    TextView v=new TextView(this); v.setText(text);v.setTextColor(INK);v.setTextSize(size);
    if(bold)v.setTypeface(Typeface.DEFAULT_BOLD);
    v.setPadding(0,dp(8),0,dp(8));page.addView(v);return v;
  }
  private Button action(LinearLayout host,String title,boolean primary,View.OnClickListener listener){
    Button b=new Button(this);b.setText(title);b.setAllCaps(false);b.setTextSize(16);
    b.setTextColor(primary?WHITE:INK);b.setBackground(shape(primary?INK:WHITE));
    b.setPadding(dp(12),dp(12),dp(12),dp(12));b.setMinimumHeight(dp(54));
    LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);
    if(host.getOrientation()==LinearLayout.HORIZONTAL){p.width=0;p.weight=1;p.setMargins(dp(3),0,dp(3),0);}
    else p.setMargins(0,dp(4),0,dp(4));
    b.setOnClickListener(listener);host.addView(b,p);return b;
  }
  private static final String HOME="https://cognexaai.lovable.app/";
  private WebView web;
  private ScrollView timer;
  private LinearLayout error;
  private ProgressBar loading;
  private ValueCallback<Uri[]> picker;
  private boolean failed;
  private static boolean trusted(Uri uri){
    return uri!=null && "https".equals(uri.getScheme()) &&
      "cognexaai.lovable.app".equalsIgnoreCase(uri.getEncodedAuthority());
  }
  private void offline(){
    failed=true;
    loading.setVisibility(View.GONE);
    web.setVisibility(View.GONE);
    error.setVisibility(View.VISIBLE);
  }
  private void initBrowser(Bundle state){
    FrameLayout root=new FrameLayout(this);
    root.setBackgroundColor(PAPER);
    root.setOnApplyWindowInsetsListener((v,i)->{
      v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),
        i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
      return i.consumeSystemWindowInsets();
    });
    web=new WebView(this);
    root.addView(web);
    error=new LinearLayout(this);
    error.setOrientation(LinearLayout.VERTICAL);
    error.setGravity(Gravity.CENTER);
    error.setPadding(dp(24),0,dp(24),0);
    TextView note=new TextView(this);
    note.setText("Cognexa couldn’t connect. Check your internet connection or use the offline timer.");
    note.setTextSize(18);note.setTextColor(INK);error.addView(note);
    action(error,"Try again",true,v->web.loadUrl(HOME));
    action(error,"Offline timer",false,v->timer.setVisibility(View.VISIBLE));
    error.setVisibility(View.GONE);root.addView(error);
    loading=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
    root.addView(loading,new FrameLayout.LayoutParams(-1,dp(4),Gravity.TOP));
    timer.setVisibility(View.GONE);root.addView(timer);
    setContentView(root);
    web.setBackgroundColor(PAPER);
    WebSettings settings=web.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    settings.setJavaScriptCanOpenWindowsAutomatically(false);
    CookieManager.getInstance().setAcceptCookie(true);
    CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
    web.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest r){
        if(!r.isForMainFrame() || trusted(r.getUrl()))return false;
        Toast.makeText(MainActivity.this,"External link blocked. For sign-in, use your Cognexa email and password.",Toast.LENGTH_LONG).show();
        return true;
      }
      @Override public void onPageStarted(WebView view,String url,android.graphics.Bitmap icon){
        if(!trusted(Uri.parse(url))){view.stopLoading();offline();return;}
        failed=false;error.setVisibility(View.GONE);web.setVisibility(View.VISIBLE);
        loading.setVisibility(View.VISIBLE);
      }
      @Override public void onPageFinished(WebView view,String url){
        loading.setVisibility(View.GONE);
        if(!failed && trusted(Uri.parse(url))){
          CookieManager.getInstance().flush();
          view.evaluateJavascript("document.title==='Cognexa offline'",result->{
            if("true".equals(result))offline();
          });
        }
      }
      @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){
        if(r.isForMainFrame())offline();
      }
      @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse e){
        if(r.isForMainFrame() && e.getStatusCode()>=500)offline();
      }
    });
    web.setWebChromeClient(new WebChromeClient(){
      @Override public void onProgressChanged(WebView v,int progress){loading.setProgress(progress);}
      @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
        if(v.getUrl()==null || !trusted(Uri.parse(v.getUrl())))return false;
        if(picker!=null)picker.onReceiveValue(null);
        picker=cb;
        Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        pick.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/*","application/pdf","text/plain"});
        pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
        try{startActivityForResult(pick,27);}catch(ActivityNotFoundException unavailable){
          picker=null;cb.onReceiveValue(null);
        }
        return true;
      }
    });
    if(state==null || web.restoreState(state)==null)web.loadUrl(HOME);
    if(state!=null && state.getBoolean("timer"))timer.setVisibility(View.VISIBLE);
  }
  @Override protected void onActivityResult(int request,int result,Intent data){
    super.onActivityResult(request,result,data);
    if(request!=27 || picker==null)return;
    ArrayList<Uri> files=new ArrayList<>();
    if(result==RESULT_OK && data!=null){
      ClipData clip=data.getClipData();
      int count=clip==null?1:Math.min(clip.getItemCount(),10);
      for(int i=0;i<count;i++){
        Uri u=clip==null?data.getData():clip.getItemAt(i).getUri();
        if(u!=null && "content".equals(u.getScheme()))files.add(u);
      }
    }
    ValueCallback<Uri[]> cb=picker;picker=null;
    cb.onReceiveValue(files.isEmpty()?null:files.toArray(new Uri[0]));
  }
  @Override public void onBackPressed(){
    if(timer.getVisibility()==View.VISIBLE){timer.setVisibility(View.GONE);return;}
    if(!failed && web.canGoBack()){web.goBack();return;}
    if(!failed && web.getUrl()!=null && !HOME.equals(web.getUrl())){web.loadUrl(HOME);return;}
    super.onBackPressed();
  }
  @Override protected void onSaveInstanceState(Bundle state){
    super.onSaveInstanceState(state);web.saveState(state);state.putBoolean("timer",timer.getVisibility()==View.VISIBLE);
  }
  @Override protected void onDestroy(){
    if(picker!=null)picker.onReceiveValue(null);
    ((ViewGroup)web.getParent()).removeView(web);web.destroy();super.onDestroy();
  }
  private void save(){
    getPreferences(MODE_PRIVATE).edit().putLong("end",end).putLong("remaining",remaining).apply();
  }
  private final Runnable tick=new Runnable(){
    public void run(){
      handler.removeCallbacks(this);
      if(end>0){
        remaining=Math.max(0,Math.min(1500000L,end-System.currentTimeMillis()));
        if(remaining==0){end=0;save();clock.announceForAccessibility("Focus session complete");}
        else handler.postDelayed(this,500);
      }
      long s=(remaining+999)/1000;
      clock.setText(s==0?"Session complete":String.format(Locale.US,"%02d:%02d",s/60,s%60));
      play.setText(end>0?"Pause":remaining==1500000L?"Start":remaining==0?"Again":"Resume");
    }
  };
  public void onCreate(Bundle state){
    super.onCreate(state);
    SharedPreferences prefs=getPreferences(MODE_PRIVATE);
    end=prefs.getLong("end",0);remaining=prefs.getLong("remaining",1500000L);
    ScrollView scroll=new ScrollView(this);scroll.setBackgroundColor(PAPER);
    page=new LinearLayout(this);page.setOrientation(LinearLayout.VERTICAL);
    page.setPadding(dp(22),dp(22),dp(22),dp(28));scroll.addView(page);
    timer=scroll;
    label("Cognexa",32,true);
    action(page,"Return to Cognexa",true,v->timer.setVisibility(View.GONE));
    label("Focus session",19,true);
    clock=label("25:00",36,true);clock.setGravity(Gravity.CENTER);
    LinearLayout row=new LinearLayout(this);page.addView(row);
    play=action(row,"Start",true,v->{
      if(end>0){remaining=Math.max(0,end-System.currentTimeMillis());end=0;}
      else{if(remaining==0)remaining=1500000L;end=System.currentTimeMillis()+remaining;}
      save();tick.run();
    });
    action(row,"Reset",false,v->{end=0;remaining=1500000L;save();tick.run();});
    label("This timer works offline.",14,false);
    initBrowser(state);
  }
  protected void onResume(){super.onResume();web.onResume();tick.run();}
  protected void onPause(){handler.removeCallbacks(tick);web.onPause();CookieManager.getInstance().flush();super.onPause();}
}
