import {Injectable} from '@nestjs/common';
import {DataSource} from 'typeorm';
@Injectable()
export class Database{
 private readonly source:DataSource;
 private opening?:Promise<DataSource>;
 constructor(){const url=process.env.DATABASE_URL;if(!url)throw new Error('DATABASE_URL required');this.source=new DataSource({type:'postgres',url,ssl:process.env.DB_SSL==='true'?{rejectUnauthorized:true}:false});}
 async db():Promise<DataSource>{if(this.source.isInitialized)return this.source;if(!this.opening)this.opening=this.source.initialize().finally(()=>{this.opening=undefined;});return this.opening;}
}
